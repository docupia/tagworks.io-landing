-- Bamboo Echo (/bambooecho): an anonymous bamboo forest (2026-12-14).
--
-- Signed-in members write short anonymous posts; anyone reads them one at a
-- time in a random order. The writer is stored only so limits and abuse can be
-- handled; it is never returned to readers.
-- Limits: 2,000 characters a post (about one A4 page), 10 posts a day (Korea
-- time) per member. The super administrator has no daily limit and can delete.

create table public.bamboo_posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint bamboo_posts_body check (char_length(btrim(body)) between 1 and 2000)
);

create index bamboo_posts_owner_day on public.bamboo_posts (owner_id, created_at desc);

alter table public.bamboo_posts enable row level security;
revoke all on public.bamboo_posts from public, anon, authenticated;

-- Start of today in Korea time, the boundary of the daily limit.
create function public.bamboo_day_start()
returns timestamptz language sql stable set search_path = '' as $$
  select date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
$$;

-- How many posts the member wrote today (Korea time).
create function public.bamboo_today_count(target_owner_id uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.bamboo_posts
  where owner_id = target_owner_id and created_at >= public.bamboo_day_start();
$$;

-- Writes a post. Returns the new post id, or null when today's limit is used up.
-- Super administrators (billing_accounts.is_super_admin) have no daily limit.
create function public.bamboo_write(target_owner_id uuid, post_body text, daily_limit integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  is_admin boolean;
  new_id uuid;
begin
  -- One writer at a time per member, so two quick posts cannot both pass the count.
  perform pg_advisory_xact_lock(hashtextextended('bamboo:' || target_owner_id::text, 0));
  select coalesce(b.is_super_admin, false) into is_admin
  from public.billing_accounts b where b.owner_id = target_owner_id;
  if not coalesce(is_admin, false) and public.bamboo_today_count(target_owner_id) >= daily_limit then
    return null;
  end if;
  insert into public.bamboo_posts (owner_id, body) values (target_owner_id, btrim(post_body))
  returning id into new_id;
  return new_id;
end;
$$;

-- A shuffled reading order: up to max_items post ids in random order.
create function public.bamboo_sequence(max_items integer)
returns table (id uuid)
language sql volatile security definer set search_path = '' as $$
  select p.id from public.bamboo_posts p
  order by random()
  limit least(greatest(coalesce(max_items, 100), 1), 500);
$$;

-- The posts for some ids of a sequence. No writer information.
create function public.bamboo_posts_by_ids(post_ids uuid[])
returns table (id uuid, body text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.body, p.created_at from public.bamboo_posts p
  where p.id = any(post_ids[1:20]);
$$;

create function public.bamboo_delete(admin_owner_id uuid, post_id uuid)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform public.require_super_admin(admin_owner_id);
  delete from public.bamboo_posts where id = post_id;
end;
$$;

revoke all on function public.bamboo_day_start() from public;
revoke all on function public.bamboo_today_count(uuid) from public, anon, authenticated;
revoke all on function public.bamboo_write(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.bamboo_sequence(integer) from public, anon, authenticated;
revoke all on function public.bamboo_posts_by_ids(uuid[]) from public, anon, authenticated;
revoke all on function public.bamboo_delete(uuid, uuid) from public, anon, authenticated;
grant execute on function public.bamboo_today_count(uuid) to tagworks_ingest;
grant execute on function public.bamboo_write(uuid, text, integer) to tagworks_ingest;
grant execute on function public.bamboo_sequence(integer) to tagworks_ingest;
grant execute on function public.bamboo_posts_by_ids(uuid[]) to tagworks_ingest;
grant execute on function public.bamboo_delete(uuid, uuid) to tagworks_ingest;
