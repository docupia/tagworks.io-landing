-- /admin loads one tab at a time (2026-12-12). The menu badges and the overview
-- need only four numbers, so they come from one small query instead of every list.
create function public.admin_counts(admin_owner_id uuid)
returns table (new_consulting integer, new_inquiries integer, beta_applied integer, confirmed_subscribers integer)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.require_super_admin(admin_owner_id);
  return query select
    (select count(*)::integer from public.consulting_inquiries where status = 'new'),
    (select count(*)::integer from public.custom_inquiries where status = 'new'),
    (select count(*)::integer from public.notes_beta_applications where status = 'applied'),
    (select count(*)::integer from public.newsletter_subscribers where status = 'confirmed');
end;
$$;
revoke all on function public.admin_counts(uuid) from public, anon, authenticated;
grant execute on function public.admin_counts(uuid) to tagworks_ingest;
