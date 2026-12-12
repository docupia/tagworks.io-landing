-- Public notes and /search (2026-12-12).
--
-- A note stays on the member's device until they make it public. Making it
-- public copies the note here under a random slug, so tagworks.io/n/<slug> opens
-- without logging in; later edits on the device update this copy, and making it
-- private deletes it. /search lists public notes (by tag, optionally by text) and
-- published Hosting pages (by title and description), newest first, 10 at most.
-- A Hosting page can be left out of /search with pages.searchable.

create table public.public_notes (
  slug text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  note_id text not null,
  body text not null,
  tags text[] not null default '{}',
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, note_id),
  constraint public_notes_slug check (slug ~ '^[a-z0-9]{10}$'),
  constraint public_notes_note_id check (char_length(note_id) between 1 and 100),
  constraint public_notes_body check (char_length(body) <= 20000),
  constraint public_notes_tags check (cardinality(tags) <= 30)
);

create index public_notes_recent on public.public_notes (published_at desc);

alter table public.public_notes enable row level security;
revoke all on public.public_notes from public, anon, authenticated;

alter table public.pages add column searchable boolean not null default true;

-- LIKE pattern for a search term: % and _ match themselves.
create function public.search_pattern(term text)
returns text language sql immutable set search_path = '' as $$
  select '%' || replace(replace(replace(coalesce(term, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

-- Makes a note public, or updates its public copy. Returns the slug (kept across updates)
-- or 'limit' when the member already has max_public public notes.
create function public.publish_note(
  target_owner_id uuid, target_note_id text, note_body text, note_tags text[], new_slug text, max_public integer
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  found_slug text;
begin
  update public.public_notes
  set body = note_body, tags = coalesce(note_tags, '{}'), updated_at = now()
  where owner_id = target_owner_id and note_id = target_note_id
  returning slug into found_slug;
  if found_slug is not null then return found_slug; end if;

  if (select count(*) from public.public_notes where owner_id = target_owner_id) >= max_public then
    return 'limit';
  end if;
  insert into public.public_notes (slug, owner_id, note_id, body, tags)
  values (new_slug, target_owner_id, target_note_id, note_body, coalesce(note_tags, '{}'));
  return new_slug;
end;
$$;

create function public.unpublish_note(target_owner_id uuid, target_note_id text)
returns void language sql security definer set search_path = '' as $$
  delete from public.public_notes where owner_id = target_owner_id and note_id = target_note_id;
$$;

-- The member's public notes, so the notes app can show which ones are public.
create function public.list_my_public_notes(target_owner_id uuid)
returns table (note_id text, slug text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.note_id, n.slug, n.updated_at from public.public_notes n where n.owner_id = target_owner_id;
$$;

-- One public note for /n/<slug>. Nothing about the owner is returned.
create function public.get_public_note(target_slug text)
returns table (slug text, body text, tags text[], published_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.slug, n.body, n.tags, n.published_at, n.updated_at from public.public_notes n where n.slug = target_slug;
$$;

-- /search, notes: tags match first; with include_body the text is searched too.
create function public.search_public_notes(term text, include_body boolean, max_items integer)
returns table (slug text, body text, tags text[], published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with matched as (
    select n.slug, n.body, n.tags, n.published_at,
           exists (select 1 from unnest(n.tags) as t(tag) where t.tag ilike public.search_pattern(btrim(term, ' #'))) as tag_match
    from public.public_notes n
  )
  select m.slug, m.body, m.tags, m.published_at
  from matched m
  where coalesce(btrim(term, ' #'), '') = ''
     or m.tag_match
     or (include_body and m.body ilike public.search_pattern(btrim(term)))
  order by m.tag_match desc, m.published_at desc
  limit least(greatest(coalesce(max_items, 10), 1), 50);
$$;

-- /search, Hosting: published pages that are not hidden from search, by title and description.
create function public.search_public_pages(term text, max_items integer)
returns table (slug text, title text, description text, published_at timestamptz, username text)
language sql stable security definer set search_path = '' as $$
  select p.slug, p.title, p.description, p.published_at, pp.username
  from public.pages p
  left join public.public_profiles pp on pp.owner_id = p.owner_id
  where p.status = 'published' and p.deleted_at is null and p.searchable
    and (coalesce(btrim(term), '') = ''
         or p.title ilike public.search_pattern(btrim(term))
         or p.description ilike public.search_pattern(btrim(term)))
  order by p.published_at desc nulls last
  limit least(greatest(coalesce(max_items, 10), 1), 50);
$$;

-- Hosting app: show or hide one of the owner's pages in /search.
create function public.set_page_searchable(target_owner_id uuid, target_page_id uuid, value boolean)
returns void language sql security definer set search_path = '' as $$
  update public.pages set searchable = value
  where id = target_page_id and owner_id = target_owner_id and deleted_at is null;
$$;

create function public.hidden_from_search_page_ids(target_owner_id uuid)
returns table (id uuid)
language sql stable security definer set search_path = '' as $$
  select p.id from public.pages p where p.owner_id = target_owner_id and not p.searchable and p.deleted_at is null;
$$;

revoke all on function public.search_pattern(text) from public;
revoke all on function public.publish_note(uuid, text, text, text[], text, integer) from public, anon, authenticated;
revoke all on function public.unpublish_note(uuid, text) from public, anon, authenticated;
revoke all on function public.list_my_public_notes(uuid) from public, anon, authenticated;
revoke all on function public.get_public_note(text) from public, anon, authenticated;
revoke all on function public.search_public_notes(text, boolean, integer) from public, anon, authenticated;
revoke all on function public.search_public_pages(text, integer) from public, anon, authenticated;
revoke all on function public.set_page_searchable(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.hidden_from_search_page_ids(uuid) from public, anon, authenticated;
grant execute on function public.search_pattern(text) to tagworks_ingest;
grant execute on function public.publish_note(uuid, text, text, text[], text, integer) to tagworks_ingest;
grant execute on function public.unpublish_note(uuid, text) to tagworks_ingest;
grant execute on function public.list_my_public_notes(uuid) to tagworks_ingest;
grant execute on function public.get_public_note(text) to tagworks_ingest;
grant execute on function public.search_public_notes(text, boolean, integer) to tagworks_ingest;
grant execute on function public.search_public_pages(text, integer) to tagworks_ingest;
grant execute on function public.set_page_searchable(uuid, uuid, boolean) to tagworks_ingest;
grant execute on function public.hidden_from_search_page_ids(uuid) to tagworks_ingest;
