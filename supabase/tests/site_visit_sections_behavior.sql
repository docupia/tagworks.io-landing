begin;
do $$
declare
  v1 constant uuid := '91000000-0000-4000-8000-000000000001';
  v2 constant uuid := '91000000-0000-4000-8000-000000000002';
  today constant date := (now() at time zone 'Asia/Seoul')::date;
  result text;
begin
  if has_table_privilege('anon', 'public.site_section_daily_visitors', 'SELECT')
    or has_table_privilege('authenticated', 'public.site_section_daily_visitors', 'SELECT,INSERT,UPDATE,DELETE')
    or has_function_privilege('anon', 'public.record_site_section_visit(uuid, text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.get_site_section_visit_summary()', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.record_site_section_visit(uuid, text)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.get_site_section_visit_summary()', 'EXECUTE') then
    raise exception 'wrong grants on section visits';
  end if;

  delete from public.site_section_daily_visitors;
  perform public.record_site_section_visit(v1, 'blog');
  perform public.record_site_section_visit(v1, 'blog');
  perform public.record_site_section_visit(v1, 'labs');
  insert into public.site_section_daily_visitors (visit_date, section, visitor_id)
  values (today - 3, 'blog', v1), (today - 6, 'blog', v2), (today - 7, 'labs', v2), (today - 30, 'hosting', v2);
  select string_agg(section || range_days || '=' || visitors, ' ' order by section, range_days) into result
  from public.get_site_section_visit_summary();
  if result <> 'blog1=1 blog7=2 blog30=2 hosting1=0 hosting7=0 hosting30=0 labs1=1 labs7=1 labs30=2' then
    raise exception 'unexpected summary: %', result;
  end if;

  begin
    perform public.record_site_section_visit(v1, 'admin');
    raise exception 'an unknown section was accepted';
  exception when check_violation then null;
  end;
end $$;
rollback;
