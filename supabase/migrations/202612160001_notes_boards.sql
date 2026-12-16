-- TagWorks Notes boards (/notes → Boards), synced like the notes themselves.
--
-- A board shows the notes tagged with its name (worked out on the device, from
-- the notes' tags). A card is a note's column on one board, one row per
-- (owner, board id, note id): a note is never twice on the same board. A note
-- without a card is in "To do". Cards belong to the board id, so a rename keeps
-- them. They are stored apart from public.notes_items, whose sync (notes_sync)
-- is unchanged.
--
-- The newer updated_at wins for the same board or card. Both tables share one
-- revision sequence so a device pulls them with one cursor; syncs of one owner
-- are serialized with an advisory lock.

create sequence public.notes_boards_revision_seq;

create table public.notes_boards (
  owner_id uuid not null references auth.users(id) on delete cascade,
  board_id text not null,
  name text not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  revision bigint not null default nextval('public.notes_boards_revision_seq'),
  synced_at timestamptz not null default now(),
  primary key (owner_id, board_id),
  constraint notes_boards_id check (length(board_id) between 1 and 100 and board_id !~ '[[:cntrl:]]'),
  constraint notes_boards_name check (length(name) between 1 and 60 and name !~ '[[:cntrl:]]' and name = btrim(name))
);

create table public.notes_board_cards (
  owner_id uuid not null references auth.users(id) on delete cascade,
  board_id text not null,
  note_id text not null,
  status text not null default 'todo',
  updated_at timestamptz not null,
  revision bigint not null default nextval('public.notes_boards_revision_seq'),
  synced_at timestamptz not null default now(),
  primary key (owner_id, board_id, note_id),
  constraint notes_board_cards_note check (length(note_id) between 1 and 100 and note_id !~ '[[:cntrl:]]'),
  constraint notes_board_cards_board check (length(board_id) between 1 and 100 and board_id !~ '[[:cntrl:]]'),
  constraint notes_board_cards_status check (status in ('todo', 'in_progress', 'in_review', 'done'))
);

alter sequence public.notes_boards_revision_seq owned by public.notes_boards.revision;
create index notes_boards_owner_revision on public.notes_boards (owner_id, revision);
create index notes_board_cards_owner_revision on public.notes_board_cards (owner_id, revision);

alter table public.notes_boards enable row level security;
alter table public.notes_board_cards enable row level security;
revoke all on public.notes_boards, public.notes_board_cards from public, anon, authenticated;
revoke all on sequence public.notes_boards_revision_seq from public, anon, authenticated;

-- Applies a device's board and card changes, then returns one page of rows newer than since_revision.
--   boards: [{ id, name, createdAt, updatedAt }]; cards: [{ boardId, noteId, status, updatedAt }] (200 together at most)
-- Result: { applied, rejected: [{ kind, id, reason }], boards: [...], cards: [...], cursor, more }
create function public.notes_boards_sync(
  target_owner_id uuid, since_revision bigint, boards jsonb, cards jsonb, max_boards integer, page_limit integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  item_id text;
  item_name text;
  item_board text;
  item_status text;
  item_created timestamptz;
  item_updated timestamptz;
  existing_updated timestamptz;
  board_count integer;
  applied integer := 0;
  rejected jsonb := '[]'::jsonb;
  board_rows jsonb;
  card_rows jsonb;
  last_revision bigint;
  has_more boolean;
begin
  if target_owner_id is null or since_revision is null or since_revision < 0
    or jsonb_typeof(boards) is distinct from 'array' or jsonb_typeof(cards) is distinct from 'array'
    or jsonb_array_length(boards) + jsonb_array_length(cards) > 200
    or max_boards is null or max_boards < 0 or page_limit is null or page_limit not between 1 and 1000 then
    raise exception 'invalid notes boards sync request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('notes_boards_sync:' || target_owner_id::text, 0));

  select count(*) into board_count from public.notes_boards b where b.owner_id = target_owner_id;

  for item in select value from jsonb_array_elements(boards) loop
    begin
      item_id := item->>'id';
      item_name := item->>'name';
      item_updated := (item->>'updatedAt')::timestamptz;
      item_created := coalesce((item->>'createdAt')::timestamptz, item_updated);
      if item_id is null or length(item_id) not between 1 and 100 or item_id ~ '[[:cntrl:]]'
        or item_updated is null or item_updated > now() + interval '1 day'
        or item_name is null or length(item_name) not between 1 and 60 or item_name ~ '[[:cntrl:]]' or item_name <> btrim(item_name) then
        raise exception 'invalid';
      end if;
    exception when others then
      rejected := rejected || jsonb_build_object('kind', 'board', 'id', left(coalesce(item->>'id', ''), 100), 'reason', 'invalid');
      continue;
    end;

    select b.updated_at into existing_updated from public.notes_boards b
    where b.owner_id = target_owner_id and b.board_id = item_id;
    if found and existing_updated >= item_updated then continue; end if;
    if not found then
      if board_count >= max_boards then
        rejected := rejected || jsonb_build_object('kind', 'board', 'id', item_id, 'reason', 'limit');
        continue;
      end if;
      board_count := board_count + 1;
    end if;

    insert into public.notes_boards as b (owner_id, board_id, name, created_at, updated_at)
    values (target_owner_id, item_id, item_name, item_created, item_updated)
    on conflict (owner_id, board_id) do update set
      name = excluded.name,
      created_at = least(b.created_at, excluded.created_at),
      updated_at = excluded.updated_at,
      revision = nextval('public.notes_boards_revision_seq'),
      synced_at = now();
    applied := applied + 1;
  end loop;

  for item in select value from jsonb_array_elements(cards) loop
    begin
      item_id := item->>'noteId';
      item_board := item->>'boardId';
      item_status := item->>'status';
      item_updated := (item->>'updatedAt')::timestamptz;
      if item_id is null or length(item_id) not between 1 and 100 or item_id ~ '[[:cntrl:]]'
        or item_board is null or length(item_board) not between 1 and 100 or item_board ~ '[[:cntrl:]]'
        or item_status is null or item_status not in ('todo', 'in_progress', 'in_review', 'done')
        or item_updated is null or item_updated > now() + interval '1 day' then
        raise exception 'invalid';
      end if;
    exception when others then
      rejected := rejected || jsonb_build_object('kind', 'card', 'id', left(coalesce(item->>'noteId', ''), 100), 'reason', 'invalid');
      continue;
    end;

    select c.updated_at into existing_updated from public.notes_board_cards c
    where c.owner_id = target_owner_id and c.board_id = item_board and c.note_id = item_id;
    if found and existing_updated >= item_updated then continue; end if;

    insert into public.notes_board_cards as c (owner_id, board_id, note_id, status, updated_at)
    values (target_owner_id, item_board, item_id, item_status, item_updated)
    on conflict (owner_id, board_id, note_id) do update set
      status = excluded.status,
      updated_at = excluded.updated_at,
      revision = nextval('public.notes_boards_revision_seq'),
      synced_at = now();
    applied := applied + 1;
  end loop;

  with page as (
    select * from (
      select 'board'::text as kind, b.board_id as id, b.name, null::text as board_id, null::text as status,
             b.created_at, b.updated_at, b.revision
      from public.notes_boards b
      where b.owner_id = target_owner_id and b.revision > since_revision
      union all
      select 'card', c.note_id, null, c.board_id, c.status, null, c.updated_at, c.revision
      from public.notes_board_cards c
      where c.owner_id = target_owner_id and c.revision > since_revision
    ) r
    order by r.revision
    limit page_limit
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name,
      'createdAt', to_char(p.created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'updatedAt', to_char(p.updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) order by p.revision) filter (where p.kind = 'board'), '[]'::jsonb),
    coalesce(jsonb_agg(jsonb_build_object(
      'noteId', p.id, 'boardId', p.board_id, 'status', p.status,
      'updatedAt', to_char(p.updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) order by p.revision) filter (where p.kind = 'card'), '[]'::jsonb),
    max(p.revision)
  into board_rows, card_rows, last_revision
  from page p;

  select exists (
    select 1 from public.notes_boards b
    where b.owner_id = target_owner_id and b.revision > coalesce(last_revision, since_revision)
  ) or exists (
    select 1 from public.notes_board_cards c
    where c.owner_id = target_owner_id and c.revision > coalesce(last_revision, since_revision)
  ) into has_more;

  return jsonb_build_object(
    'applied', applied,
    'rejected', rejected,
    'boards', board_rows,
    'cards', card_rows,
    'cursor', coalesce(last_revision, since_revision),
    'more', has_more
  );
end;
$$;

revoke all on function public.notes_boards_sync(uuid, bigint, jsonb, jsonb, integer, integer) from public, anon, authenticated;
grant execute on function public.notes_boards_sync(uuid, bigint, jsonb, jsonb, integer, integer) to tagworks_ingest;
