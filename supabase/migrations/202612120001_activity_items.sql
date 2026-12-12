-- My space activity feed (/account): what the member made in any TagWorks app,
-- newest first, regardless of the app.
--
-- One row per piece of content (a Hosting page, a synced note; Bamboo Echo
-- later), kept up to date by triggers on each app's own table. The feed reads
-- only this table through one index, so it costs the same however many apps
-- write to it. Notes that never synced live only on the device; the page reads
-- those from IndexedDB and merges them in the browser.

create table public.activity_items (
  owner_id uuid not null references auth.users(id) on delete cascade,
  app text not null,
  item_id text not null,
  -- hosting: published | paused · notes: note
  kind text not null,
  -- Hosting: the page title. Notes: the first non-empty line (the page shortens it).
  title text not null default '',
  occurred_at timestamptz not null,
  primary key (owner_id, app, item_id),
  constraint activity_items_app check (app in ('hosting', 'notes', 'bambooecho')),
  constraint activity_items_title check (length(title) <= 300)
);

create index activity_items_feed on public.activity_items (owner_id, occurred_at desc);

alter table public.activity_items enable row level security;
revoke all on public.activity_items from public, anon, authenticated;

-- Hosting pages: published or paused pages appear; drafts and deleted pages do not.
create function public.activity_from_page()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.activity_items
    where owner_id = old.owner_id and app = 'hosting' and item_id = old.id::text;
    return old;
  end if;
  if new.deleted_at is not null or new.status not in ('published', 'paused') then
    delete from public.activity_items
    where owner_id = new.owner_id and app = 'hosting' and item_id = new.id::text;
    return new;
  end if;
  insert into public.activity_items (owner_id, app, item_id, kind, title, occurred_at)
  values (new.owner_id, 'hosting', new.id::text, new.status, left(new.title, 300),
          coalesce(new.last_edited_at, new.published_at, new.created_at))
  on conflict (owner_id, app, item_id) do update
    set kind = excluded.kind, title = excluded.title, occurred_at = excluded.occurred_at
    where (public.activity_items.kind, public.activity_items.title, public.activity_items.occurred_at)
      is distinct from (excluded.kind, excluded.title, excluded.occurred_at);
  return new;
end;
$$;
revoke all on function public.activity_from_page() from public;

create trigger pages_activity
after insert or update of status, title, deleted_at, last_edited_at, published_at or delete
on public.pages
for each row execute function public.activity_from_page();

-- Synced notes: a tombstone (deleted_at) removes the note from the feed.
create function public.activity_from_note()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.activity_items
    where owner_id = old.owner_id and app = 'notes' and item_id = old.note_id;
    return old;
  end if;
  if new.deleted_at is not null then
    delete from public.activity_items
    where owner_id = new.owner_id and app = 'notes' and item_id = new.note_id;
    return new;
  end if;
  insert into public.activity_items (owner_id, app, item_id, kind, title, occurred_at)
  values (new.owner_id, 'notes', new.note_id, 'note',
          left(coalesce(substring(new.body from '^\s*([^\n]+)'), ''), 300), new.updated_at)
  on conflict (owner_id, app, item_id) do update
    set title = excluded.title, occurred_at = excluded.occurred_at
    where (public.activity_items.title, public.activity_items.occurred_at)
      is distinct from (excluded.title, excluded.occurred_at);
  return new;
end;
$$;
revoke all on function public.activity_from_note() from public;

create trigger notes_items_activity
after insert or update of body, updated_at, deleted_at or delete
on public.notes_items
for each row execute function public.activity_from_note();

-- What already exists.
insert into public.activity_items (owner_id, app, item_id, kind, title, occurred_at)
select owner_id, 'hosting', id::text, status, left(title, 300),
       coalesce(last_edited_at, published_at, created_at)
from public.pages
where deleted_at is null and status in ('published', 'paused')
on conflict do nothing;

insert into public.activity_items (owner_id, app, item_id, kind, title, occurred_at)
select owner_id, 'notes', note_id, 'note',
       left(coalesce(substring(body from '^\s*([^\n]+)'), ''), 300), updated_at
from public.notes_items
where deleted_at is null
on conflict do nothing;

-- The newest items of one member. before pages further back (keyset), for "more" later.
create function public.get_activity_feed(target_owner_id uuid, before timestamptz default null, max_items integer default 20)
returns table (app text, item_id text, kind text, title text, occurred_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.app, a.item_id, a.kind, a.title, a.occurred_at
  from public.activity_items a
  where a.owner_id = target_owner_id
    and (before is null or a.occurred_at < before)
  order by a.occurred_at desc, a.app, a.item_id
  limit least(greatest(coalesce(max_items, 20), 1), 50);
$$;
revoke all on function public.get_activity_feed(uuid, timestamptz, integer) from public;
grant execute on function public.get_activity_feed(uuid, timestamptz, integer) to tagworks_ingest;
