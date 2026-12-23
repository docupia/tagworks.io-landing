-- Unique visitors by section of tagworks.io (hosting, blog, labs), shown on /admin.
-- Same rules as site_daily_visitors: a random first-party cookie id per day (Asia/Seoul),
-- no IP address, user agent or address of the page. The site-wide total is unchanged and
-- keeps coming from site_daily_visitors; one visitor can be in several sections.
create table public.site_section_daily_visitors (
  visit_date date not null,
  section text not null check (section in ('hosting', 'blog', 'labs')),
  visitor_id uuid not null,
  primary key (visit_date, section, visitor_id)
);
alter table public.site_section_daily_visitors enable row level security;
revoke all on public.site_section_daily_visitors from public, anon, authenticated;

create function public.record_site_section_visit(visitor uuid, visited_section text)
returns void language sql security definer set search_path = '' as $$
  insert into public.site_section_daily_visitors (visit_date, section, visitor_id)
  values ((pg_catalog.now() at time zone 'Asia/Seoul')::date, visited_section, visitor)
  on conflict (visit_date, section, visitor_id) do nothing;
$$;
revoke all on function public.record_site_section_visit(uuid, text) from public, anon, authenticated;
grant execute on function public.record_site_section_visit(uuid, text) to tagworks_ingest;

-- Distinct visitors across each whole range, one row per section and range (0 when none).
create function public.get_site_section_visit_summary()
returns table (section text, range_days integer, visitors bigint)
language sql stable security definer set search_path = '' as $$
  with today as (select (pg_catalog.now() at time zone 'Asia/Seoul')::date as day)
  select s.name, r.days, count(distinct v.visitor_id)
  from (values ('hosting', 1), ('blog', 2), ('labs', 3)) as s(name, position)
  cross join (values (1), (7), (30)) as r(days)
  cross join today
  left join public.site_section_daily_visitors v
    on v.section = s.name and v.visit_date > today.day - r.days and v.visit_date <= today.day
  group by s.name, s.position, r.days
  order by s.position, r.days;
$$;
revoke all on function public.get_site_section_visit_summary() from public, anon, authenticated;
grant execute on function public.get_site_section_visit_summary() to tagworks_ingest;
