-- Comments and 5-star ratings under every Labs app, blog post and Web Design Lab experiment.
--
-- A page is named by its path without the first slash ('labs/notes', 'blog/work-alone-beta',
-- 'webdesign/0016'); the server checks that the page exists. Signed-in members only: one rating
-- each per page, which they can change or take back, and any number of comments, which they can
-- delete. Comments are stored and shown as plain text. A member's e-mail never leaves these
-- functions except to the super admin.

create table public.feedback_ratings (
  page text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  stars smallint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (page, owner_id),
  constraint feedback_ratings_page check (page ~ '^(labs|blog|webdesign)/[a-z0-9]+(-[a-z0-9]+)*$' and length(page) <= 120),
  constraint feedback_ratings_stars check (stars between 1 and 5)
);
create index feedback_ratings_owner on public.feedback_ratings (owner_id);

create table public.feedback_comments (
  id uuid primary key default gen_random_uuid(),
  page text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint feedback_comments_page check (page ~ '^(labs|blog|webdesign)/[a-z0-9]+(-[a-z0-9]+)*$' and length(page) <= 120),
  constraint feedback_comments_body check (length(btrim(body)) between 1 and 1000)
);
create index feedback_comments_page_created on public.feedback_comments (page, created_at desc);
create index feedback_comments_owner_created on public.feedback_comments (owner_id, created_at desc);
create index feedback_comments_created on public.feedback_comments (created_at desc);

alter table public.feedback_ratings enable row level security;
alter table public.feedback_comments enable row level security;
revoke all on public.feedback_ratings, public.feedback_comments from public, anon, authenticated;

create trigger feedback_ratings_updated_at
before update on public.feedback_ratings
for each row execute function public.set_updated_at();

-- Set, change or (with null) take back a member's rating.
create function public.feedback_rate(member uuid, target_page text, new_stars integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if new_stars is null then
    delete from public.feedback_ratings where page = target_page and owner_id = member;
  else
    insert into public.feedback_ratings(page, owner_id, stars) values (target_page, member, new_stars)
    on conflict (page, owner_id) do update set stars = excluded.stars;
  end if;
end;
$$;

-- Add a comment. At most 5 in ten minutes and 30 a day per member (SQLSTATE TW429 past that).
create function public.feedback_comment(member uuid, target_page text, comment_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  recent integer;
  today integer;
  new_id uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(member::text, 1223));
  select count(*) filter (where created_at > now() - interval '10 minutes'), count(*)
    into recent, today
  from public.feedback_comments where owner_id = member and created_at > now() - interval '1 day';
  if recent >= 5 or today >= 30 then
    raise exception 'too many comments' using errcode = 'TW429';
  end if;
  insert into public.feedback_comments(page, owner_id, body) values (target_page, member, btrim(comment_body))
  returning id into new_id;
  return new_id;
end;
$$;

-- Delete a comment: its writer, or the super admin. False when there is nothing the member may delete.
create function public.feedback_delete_comment(member uuid, comment_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.feedback_comments c
  where c.id = comment_id
    and (c.owner_id = member or exists (select 1 from public.billing_accounts b where b.owner_id = member and b.is_super_admin));
  return found;
end;
$$;

-- Everything one page shows. `viewer` may be null (signed out).
-- Writers appear by public username, or by a short code made from their account id.
create function public.feedback_get(target_page text, viewer uuid, max_rows integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (
    select exists (select 1 from public.billing_accounts b where b.owner_id = viewer and b.is_super_admin) as admin
  ), shown as (
    select c.id, c.owner_id, c.body, c.created_at
    from public.feedback_comments c where c.page = target_page
    order by c.created_at desc, c.id
    limit least(greatest(coalesce(max_rows, 20), 1), 200)
  )
  select jsonb_build_object(
    'average', (select round(avg(r.stars), 1) from public.feedback_ratings r where r.page = target_page),
    'ratings', (select count(*) from public.feedback_ratings r where r.page = target_page),
    'mine', (select r.stars from public.feedback_ratings r where r.page = target_page and r.owner_id = viewer),
    'username', (select p.username from public.public_profiles p where p.owner_id = viewer),
    'code', case when viewer is not null then substr(md5('tagworks-feedback:' || viewer::text), 1, 5) end,
    'total', (select count(*) from public.feedback_comments c where c.page = target_page),
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'username', p.username,
        'code', substr(md5('tagworks-feedback:' || s.owner_id::text), 1, 5),
        'team', coalesce(b.is_super_admin, false),
        'stars', r.stars,
        'body', s.body,
        'createdAt', s.created_at,
        'mine', coalesce(s.owner_id = viewer, false),
        'canDelete', coalesce(s.owner_id = viewer, false) or (select admin from me)
      ) order by s.created_at desc, s.id)
      from shown s
      left join public.public_profiles p on p.owner_id = s.owner_id
      left join public.billing_accounts b on b.owner_id = s.owner_id
      left join public.feedback_ratings r on r.page = target_page and r.owner_id = s.owner_id
    ), '[]'::jsonb)
  );
$$;

-- Admin: the newest comments on every page, with the account e-mail.
create function public.admin_list_feedback(admin_owner_id uuid, max_rows integer default 100)
returns table (id uuid, page text, email text, username text, stars smallint, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = pg_catalog, public as $$
begin
  perform public.require_super_admin(admin_owner_id);
  return query
  select c.id, c.page, u.email::text, p.username, r.stars, c.body, c.created_at
  from public.feedback_comments c
  join auth.users u on u.id = c.owner_id
  left join public.public_profiles p on p.owner_id = c.owner_id
  left join public.feedback_ratings r on r.page = c.page and r.owner_id = c.owner_id
  order by c.created_at desc
  limit least(greatest(coalesce(max_rows, 100), 1), 500);
end;
$$;

-- Admin: rating per page, most rated first.
create function public.admin_feedback_ratings(admin_owner_id uuid)
returns table (page text, average numeric, ratings bigint)
language plpgsql stable security definer set search_path = pg_catalog, public as $$
begin
  perform public.require_super_admin(admin_owner_id);
  return query
  select r.page, round(avg(r.stars), 1), count(*) from public.feedback_ratings r
  group by r.page order by count(*) desc, r.page;
end;
$$;

revoke all on function public.feedback_rate(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.feedback_comment(uuid, text, text) from public, anon, authenticated;
revoke all on function public.feedback_delete_comment(uuid, uuid) from public, anon, authenticated;
revoke all on function public.feedback_get(text, uuid, integer) from public, anon, authenticated;
revoke all on function public.admin_list_feedback(uuid, integer) from public, anon, authenticated;
revoke all on function public.admin_feedback_ratings(uuid) from public, anon, authenticated;
grant execute on function public.feedback_rate(uuid, text, integer) to tagworks_ingest;
grant execute on function public.feedback_comment(uuid, text, text) to tagworks_ingest;
grant execute on function public.feedback_delete_comment(uuid, uuid) to tagworks_ingest;
grant execute on function public.feedback_get(text, uuid, integer) to tagworks_ingest;
grant execute on function public.admin_list_feedback(uuid, integer) to tagworks_ingest;
grant execute on function public.admin_feedback_ratings(uuid) to tagworks_ingest;
