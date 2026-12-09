-- Lock down the affiliate reporting views.
--
-- Views run with their owner's privileges, so they ignore the RLS on
-- affiliates/affiliate_transactions. On hosted Supabase, objects created in
-- the public schema get default grants for anon and authenticated, which
-- would let anyone read every affiliate's revenue and commission through the
-- Data API (/rest/v1/affiliate_balances). The app reads these views only via
-- the server-side tagworks_ingest connection, so the API roles need nothing.
revoke all on public.affiliate_revenue, public.affiliate_commissions, public.affiliate_balances
  from public, anon, authenticated;

grant select on public.affiliate_revenue, public.affiliate_commissions, public.affiliate_balances
  to tagworks_ingest;
