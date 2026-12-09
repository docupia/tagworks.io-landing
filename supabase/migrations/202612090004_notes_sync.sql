-- TagWorks Notes account sync (/notes, opt-in per device).
--
-- Each device keeps its notes in IndexedDB; when the user turns sync on, the
-- device sends the notes it changed and pulls everything newer than the last
-- revision it saw. One row per (owner, note id). The newer edit wins, judged by
-- the note's own updated_at (the time it was edited on the device). A deleted
-- note stays as an empty row with deleted_at ("tombstone") so other devices
-- learn about the deletion.
--
-- revision orders changes for pulling. Syncs of one owner are serialized with
-- an advisory lock, so a device never reads revision N+1 before N is committed.

create sequence public.notes_items_revision_seq;

create table public.notes_items (
  owner_id uuid not null references auth.users(id) on delete cascade,
  note_id text not null,
  body text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  revision bigint not null default nextval('public.notes_items_revision_seq'),
  synced_at timestamptz not null default now(),
  primary key (owner_id, note_id),
  constraint notes_items_id check (length(note_id) between 1 and 100 and note_id !~ '[[:cntrl:]]'),
  constraint notes_items_body check (length(body) <= 20000),
  constraint notes_items_tags check (cardinality(tags) <= 30),
  constraint notes_items_tombstone check (deleted_at is null or (body = '' and cardinality(tags) = 0))
);

alter sequence public.notes_items_revision_seq owned by public.notes_items.revision;
create index notes_items_owner_revision on public.notes_items (owner_id, revision);

alter table public.notes_items enable row level security;
revoke all on public.notes_items from public, anon, authenticated;
revoke all on sequence public.notes_items_revision_seq from public, anon, authenticated;

-- Applies a device's changes, then returns one page of rows newer than since_revision.
--   changes: [{ id, body, tags, createdAt, updatedAt, deleted }] (at most 200)
--   max_notes: live (not deleted) notes allowed for this owner's plan
-- Result: { applied, rejected: [{ id, reason }], changes: [...], cursor, more }
create function public.notes_sync(
  target_owner_id uuid, since_revision bigint, changes jsonb, max_notes integer, page_limit integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  item_id text;
  item_body text;
  item_tags text[];
  item_created timestamptz;
  item_updated timestamptz;
  item_deleted boolean;
  existing record;
  live_count integer;
  applied integer := 0;
  rejected jsonb := '[]'::jsonb;
  rows jsonb;
  last_revision bigint;
  has_more boolean;
begin
  if target_owner_id is null or since_revision is null or since_revision < 0
    or jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 200
    or max_notes is null or max_notes < 0 or page_limit is null or page_limit not between 1 and 1000 then
    raise exception 'invalid notes sync request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('notes_sync:' || target_owner_id::text, 0));

  select count(*) into live_count from public.notes_items n where n.owner_id = target_owner_id and n.deleted_at is null;

  for item in select value from jsonb_array_elements(changes) loop
    begin
      item_id := item->>'id';
      item_deleted := coalesce((item->>'deleted')::boolean, false);
      item_updated := (item->>'updatedAt')::timestamptz;
      item_created := coalesce((item->>'createdAt')::timestamptz, item_updated);
      if item_deleted then
        item_body := '';
        item_tags := '{}';
      else
        item_body := item->>'body';
        if jsonb_typeof(item->'tags') is distinct from 'array' then raise exception 'tags'; end if;
        select coalesce(array_agg(t), '{}') into item_tags from jsonb_array_elements_text(item->'tags') t;
      end if;
      if item_id is null or length(item_id) not between 1 and 100 or item_id ~ '[[:cntrl:]]'
        or item_updated is null or item_updated > now() + interval '1 day'
        or item_body is null or length(item_body) > 20000
        or cardinality(item_tags) > 30
        or exists (select 1 from unnest(item_tags) t where length(t) not between 1 and 60) then
        raise exception 'invalid';
      end if;
    exception when others then
      rejected := rejected || jsonb_build_object('id', left(coalesce(item->>'id', ''), 100), 'reason', 'invalid');
      continue;
    end;

    select n.updated_at, n.deleted_at into existing
    from public.notes_items n where n.owner_id = target_owner_id and n.note_id = item_id;

    -- The newer edit wins; an equal or older one is already reflected.
    if found and existing.updated_at >= item_updated then
      continue;
    end if;

    -- A new live note (or one coming back from deletion) counts against the plan.
    if not item_deleted and (not found or existing.deleted_at is not null) then
      if live_count >= max_notes then
        rejected := rejected || jsonb_build_object('id', item_id, 'reason', 'limit');
        continue;
      end if;
      live_count := live_count + 1;
    elsif item_deleted and found and existing.deleted_at is null then
      live_count := live_count - 1;
    end if;

    insert into public.notes_items as n (owner_id, note_id, body, tags, created_at, updated_at, deleted_at)
    values (target_owner_id, item_id, item_body, item_tags, item_created, item_updated,
            case when item_deleted then item_updated end)
    on conflict (owner_id, note_id) do update set
      body = excluded.body,
      tags = excluded.tags,
      created_at = least(n.created_at, excluded.created_at),
      updated_at = excluded.updated_at,
      deleted_at = excluded.deleted_at,
      revision = nextval('public.notes_items_revision_seq'),
      synced_at = now();
    applied := applied + 1;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.note_id, 'body', p.body, 'tags', to_jsonb(p.tags),
           'createdAt', to_char(p.created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
           'updatedAt', to_char(p.updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
           'deleted', p.deleted_at is not null,
           'revision', p.revision
         ) order by p.revision), '[]'::jsonb),
         max(p.revision)
    into rows, last_revision
  from (
    select n.* from public.notes_items n
    where n.owner_id = target_owner_id and n.revision > since_revision
    order by n.revision
    limit page_limit
  ) p;

  select exists (
    select 1 from public.notes_items n
    where n.owner_id = target_owner_id and n.revision > coalesce(last_revision, since_revision)
  ) into has_more;

  return jsonb_build_object(
    'applied', applied,
    'rejected', rejected,
    'changes', rows,
    'cursor', coalesce(last_revision, since_revision),
    'more', has_more
  );
end;
$$;

-- For the account page: how many notes this owner keeps in sync.
create function public.notes_sync_summary(target_owner_id uuid)
returns table (notes integer, last_synced_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where n.deleted_at is null)::integer, max(n.synced_at)
  from public.notes_items n
  where n.owner_id = target_owner_id;
$$;

revoke all on function public.notes_sync(uuid, bigint, jsonb, integer, integer) from public, anon, authenticated;
revoke all on function public.notes_sync_summary(uuid) from public, anon, authenticated;
grant execute on function public.notes_sync(uuid, bigint, jsonb, integer, integer) to tagworks_ingest;
grant execute on function public.notes_sync_summary(uuid) to tagworks_ingest;
