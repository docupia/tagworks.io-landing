-- Opt-in account sync for Account Book (/accountbook) and Health Routine (/healthroutine).
--
-- Both apps keep their data in the browser (localStorage). When a signed-in user
-- turns sync on for a device, the device splits its data into small records
-- (one entry, one check, one routine, one day's weight…) and sends the records
-- it changed; it pulls every record newer than the last revision it saw. The
-- apps are kept apart from Notes and from each other: each has its own table,
-- sequence and function. The newer edit of a record wins, judged by the
-- record's updated_at (the time it was changed on the device); a deletion is an
-- edit at the moment of deleting and stays as a tombstone (deleted_at, empty
-- payload) so other devices learn about it and an older copy cannot bring the
-- record back.
--
-- The server (app/api/<app>/sync) has already checked the signed-in account and
-- validated every record's shape before calling the function; only the server
-- role may call it. Record payloads are never logged.

-- ---- accountbook ----------------------------------------------------------------

create sequence public.accountbook_records_revision_seq;

create table public.accountbook_records (
  owner_id uuid not null references auth.users(id) on delete cascade,
  record_id text not null,
  payload jsonb,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  revision bigint not null default nextval('public.accountbook_records_revision_seq'),
  synced_at timestamptz not null default now(),
  primary key (owner_id, record_id),
  constraint accountbook_records_id check (length(record_id) between 1 and 120 and record_id !~ '[[:cntrl:]]'),
  constraint accountbook_records_payload check (payload is null or octet_length(payload::text) <= 4000),
  constraint accountbook_records_tombstone check ((deleted_at is null) = (payload is not null))
);

alter sequence public.accountbook_records_revision_seq owned by public.accountbook_records.revision;
create index accountbook_records_owner_revision on public.accountbook_records (owner_id, revision);

alter table public.accountbook_records enable row level security;
revoke all on public.accountbook_records from public, anon, authenticated;
revoke all on sequence public.accountbook_records_revision_seq from public, anon, authenticated;

-- Applies a device's changes, then returns one page of records newer than since_revision.
--   changes: [{ id, data, updatedAt, deleted }] (at most 200; data is null when deleted)
--   max_records: live (not deleted) records allowed for this owner
-- Result: { applied, rejected: [{ id, reason }], changes: [...], current: [...], cursor, more }
--   current: the account's copy of records this request sent an older edit of, so
--   the device takes the newer copy even if it already pulled past it.
create function public.accountbook_sync(
  target_owner_id uuid, since_revision bigint, changes jsonb, max_records integer, page_limit integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  item_id text;
  item_data jsonb;
  item_updated timestamptz;
  item_deleted boolean;
  existing record;
  live_count integer;
  applied integer := 0;
  rejected jsonb := '[]'::jsonb;
  superseded text[] := '{}';
  rows jsonb;
  current_rows jsonb;
  last_revision bigint;
  has_more boolean;
begin
  if target_owner_id is null or since_revision is null or since_revision < 0
    or jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 200
    or max_records is null or max_records < 0 or page_limit is null or page_limit not between 1 and 1000 then
    raise exception 'invalid accountbook sync request' using errcode = '22023';
  end if;

  -- One sync per owner at a time, so a device never reads revision N+1 before N is committed.
  perform pg_advisory_xact_lock(hashtextextended('accountbook_sync:' || target_owner_id::text, 0));

  select count(*) into live_count from public.accountbook_records r where r.owner_id = target_owner_id and r.deleted_at is null;

  for item in select value from jsonb_array_elements(changes) loop
    begin
      item_id := item->>'id';
      item_deleted := coalesce((item->>'deleted')::boolean, false);
      item_updated := (item->>'updatedAt')::timestamptz;
      item_data := case when item_deleted then null else item->'data' end;
      if item_id is null or length(item_id) not between 1 and 120 or item_id ~ '[[:cntrl:]]'
        or item_updated is null or item_updated > now() + interval '1 day'
        or (not item_deleted and (item_data is null or jsonb_typeof(item_data) = 'null' or octet_length(item_data::text) > 4000)) then
        raise exception 'invalid';
      end if;
    exception when others then
      rejected := rejected || jsonb_build_object('id', left(coalesce(item->>'id', ''), 120), 'reason', 'invalid');
      continue;
    end;

    select r.updated_at, r.deleted_at into existing
    from public.accountbook_records r where r.owner_id = target_owner_id and r.record_id = item_id;

    -- The newer edit wins; an equal or older one is already reflected (the device gets the account's copy back).
    if found and existing.updated_at >= item_updated then
      superseded := superseded || item_id;
      continue;
    end if;

    -- A deletion of a record the account never had leaves a tombstone, so an older copy cannot come back later.
    if not item_deleted and (not found or existing.deleted_at is not null) then
      if live_count >= max_records then
        rejected := rejected || jsonb_build_object('id', item_id, 'reason', 'limit');
        continue;
      end if;
      live_count := live_count + 1;
    elsif item_deleted and found and existing.deleted_at is null then
      live_count := live_count - 1;
    end if;

    insert into public.accountbook_records as r (owner_id, record_id, payload, updated_at, deleted_at)
    values (target_owner_id, item_id, item_data, item_updated, case when item_deleted then item_updated end)
    on conflict (owner_id, record_id) do update set
      payload = excluded.payload,
      updated_at = excluded.updated_at,
      deleted_at = excluded.deleted_at,
      revision = nextval('public.accountbook_records_revision_seq'),
      synced_at = now();
    applied := applied + 1;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.record_id, 'data', p.payload,
           'updatedAt', to_char(p.updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
           'deleted', p.deleted_at is not null
         ) order by p.revision), '[]'::jsonb),
         max(p.revision)
    into rows, last_revision
  from (
    select r.* from public.accountbook_records r
    where r.owner_id = target_owner_id and r.revision > since_revision
    order by r.revision
    limit page_limit
  ) p;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.record_id, 'data', r.payload,
           'updatedAt', to_char(r.updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
           'deleted', r.deleted_at is not null
         )), '[]'::jsonb)
    into current_rows
  from public.accountbook_records r
  where r.owner_id = target_owner_id and r.record_id = any(superseded);

  select exists (
    select 1 from public.accountbook_records r
    where r.owner_id = target_owner_id and r.revision > coalesce(last_revision, since_revision)
  ) into has_more;

  return jsonb_build_object(
    'applied', applied,
    'rejected', rejected,
    'changes', rows,
    'current', current_rows,
    'cursor', coalesce(last_revision, since_revision),
    'more', has_more
  );
end;
$$;

revoke all on function public.accountbook_sync(uuid, bigint, jsonb, integer, integer) from public, anon, authenticated;
grant execute on function public.accountbook_sync(uuid, bigint, jsonb, integer, integer) to tagworks_ingest;

-- ---- healthroutine ----------------------------------------------------------------

create sequence public.healthroutine_records_revision_seq;

create table public.healthroutine_records (
  owner_id uuid not null references auth.users(id) on delete cascade,
  record_id text not null,
  payload jsonb,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  revision bigint not null default nextval('public.healthroutine_records_revision_seq'),
  synced_at timestamptz not null default now(),
  primary key (owner_id, record_id),
  constraint healthroutine_records_id check (length(record_id) between 1 and 120 and record_id !~ '[[:cntrl:]]'),
  constraint healthroutine_records_payload check (payload is null or octet_length(payload::text) <= 4000),
  constraint healthroutine_records_tombstone check ((deleted_at is null) = (payload is not null))
);

alter sequence public.healthroutine_records_revision_seq owned by public.healthroutine_records.revision;
create index healthroutine_records_owner_revision on public.healthroutine_records (owner_id, revision);

alter table public.healthroutine_records enable row level security;
revoke all on public.healthroutine_records from public, anon, authenticated;
revoke all on sequence public.healthroutine_records_revision_seq from public, anon, authenticated;

-- Applies a device's changes, then returns one page of records newer than since_revision.
--   changes: [{ id, data, updatedAt, deleted }] (at most 200; data is null when deleted)
--   max_records: live (not deleted) records allowed for this owner
-- Result: { applied, rejected: [{ id, reason }], changes: [...], current: [...], cursor, more }
--   current: the account's copy of records this request sent an older edit of, so
--   the device takes the newer copy even if it already pulled past it.
create function public.healthroutine_sync(
  target_owner_id uuid, since_revision bigint, changes jsonb, max_records integer, page_limit integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  item_id text;
  item_data jsonb;
  item_updated timestamptz;
  item_deleted boolean;
  existing record;
  live_count integer;
  applied integer := 0;
  rejected jsonb := '[]'::jsonb;
  superseded text[] := '{}';
  rows jsonb;
  current_rows jsonb;
  last_revision bigint;
  has_more boolean;
begin
  if target_owner_id is null or since_revision is null or since_revision < 0
    or jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 200
    or max_records is null or max_records < 0 or page_limit is null or page_limit not between 1 and 1000 then
    raise exception 'invalid healthroutine sync request' using errcode = '22023';
  end if;

  -- One sync per owner at a time, so a device never reads revision N+1 before N is committed.
  perform pg_advisory_xact_lock(hashtextextended('healthroutine_sync:' || target_owner_id::text, 0));

  select count(*) into live_count from public.healthroutine_records r where r.owner_id = target_owner_id and r.deleted_at is null;

  for item in select value from jsonb_array_elements(changes) loop
    begin
      item_id := item->>'id';
      item_deleted := coalesce((item->>'deleted')::boolean, false);
      item_updated := (item->>'updatedAt')::timestamptz;
      item_data := case when item_deleted then null else item->'data' end;
      if item_id is null or length(item_id) not between 1 and 120 or item_id ~ '[[:cntrl:]]'
        or item_updated is null or item_updated > now() + interval '1 day'
        or (not item_deleted and (item_data is null or jsonb_typeof(item_data) = 'null' or octet_length(item_data::text) > 4000)) then
        raise exception 'invalid';
      end if;
    exception when others then
      rejected := rejected || jsonb_build_object('id', left(coalesce(item->>'id', ''), 120), 'reason', 'invalid');
      continue;
    end;

    select r.updated_at, r.deleted_at into existing
    from public.healthroutine_records r where r.owner_id = target_owner_id and r.record_id = item_id;

    -- The newer edit wins; an equal or older one is already reflected (the device gets the account's copy back).
    if found and existing.updated_at >= item_updated then
      superseded := superseded || item_id;
      continue;
    end if;

    -- A deletion of a record the account never had leaves a tombstone, so an older copy cannot come back later.
    if not item_deleted and (not found or existing.deleted_at is not null) then
      if live_count >= max_records then
        rejected := rejected || jsonb_build_object('id', item_id, 'reason', 'limit');
        continue;
      end if;
      live_count := live_count + 1;
    elsif item_deleted and found and existing.deleted_at is null then
      live_count := live_count - 1;
    end if;

    insert into public.healthroutine_records as r (owner_id, record_id, payload, updated_at, deleted_at)
    values (target_owner_id, item_id, item_data, item_updated, case when item_deleted then item_updated end)
    on conflict (owner_id, record_id) do update set
      payload = excluded.payload,
      updated_at = excluded.updated_at,
      deleted_at = excluded.deleted_at,
      revision = nextval('public.healthroutine_records_revision_seq'),
      synced_at = now();
    applied := applied + 1;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.record_id, 'data', p.payload,
           'updatedAt', to_char(p.updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
           'deleted', p.deleted_at is not null
         ) order by p.revision), '[]'::jsonb),
         max(p.revision)
    into rows, last_revision
  from (
    select r.* from public.healthroutine_records r
    where r.owner_id = target_owner_id and r.revision > since_revision
    order by r.revision
    limit page_limit
  ) p;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.record_id, 'data', r.payload,
           'updatedAt', to_char(r.updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
           'deleted', r.deleted_at is not null
         )), '[]'::jsonb)
    into current_rows
  from public.healthroutine_records r
  where r.owner_id = target_owner_id and r.record_id = any(superseded);

  select exists (
    select 1 from public.healthroutine_records r
    where r.owner_id = target_owner_id and r.revision > coalesce(last_revision, since_revision)
  ) into has_more;

  return jsonb_build_object(
    'applied', applied,
    'rejected', rejected,
    'changes', rows,
    'current', current_rows,
    'cursor', coalesce(last_revision, since_revision),
    'more', has_more
  );
end;
$$;

revoke all on function public.healthroutine_sync(uuid, bigint, jsonb, integer, integer) from public, anon, authenticated;
grant execute on function public.healthroutine_sync(uuid, bigint, jsonb, integer, integer) to tagworks_ingest;
