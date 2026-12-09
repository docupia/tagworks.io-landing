begin;
insert into auth.users(id, email, aud, role)
values ('83000000-0000-4000-8000-000000000001', 'entitlements-a@example.invalid', 'authenticated', 'authenticated'),
       ('83000000-0000-4000-8000-000000000002', 'entitlements-b@example.invalid', 'authenticated', 'authenticated');

-- Closed to the Data API; only the server role can read through the function.
-- (Checked with privilege functions: the SQL editor's postgres role cannot SET ROLE tagworks_ingest.)
do $$ begin
  if has_table_privilege('anon', 'public.entitlements', 'SELECT')
    or has_table_privilege('authenticated', 'public.entitlements', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.entitlements', 'SELECT') then
    raise exception 'entitlements must not be readable directly';
  end if;
  if has_function_privilege('anon', 'public.get_app_entitlements(uuid)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.get_app_entitlements(uuid)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.get_app_entitlements(uuid)', 'EXECUTE') then
    raise exception 'wrong grants on get_app_entitlements';
  end if;
end $$;

do $$
declare
  n integer;
  row record;
begin
  -- No rows: the app's free plan applies (handled in lib/entitlements.ts).
  select count(*) into n from public.get_app_entitlements('83000000-0000-4000-8000-000000000001');
  if n <> 0 then raise exception 'expected no rows'; end if;

  insert into public.entitlements(owner_id, app, plan, status, source, period_end)
  values ('83000000-0000-4000-8000-000000000001', 'notes', 'plus', 'active', 'promo', now() + interval '30 days');

  select * into row from public.get_app_entitlements('83000000-0000-4000-8000-000000000001');
  if row.app <> 'notes' or row.plan <> 'plus' or row.source <> 'promo' then raise exception 'wrong row: %', row; end if;
  select count(*) into n from public.get_app_entitlements('83000000-0000-4000-8000-000000000002');
  if n <> 0 then raise exception 'another account''s rows leaked'; end if;

  -- updated_at moves on update.
  update public.entitlements set updated_at = now() - interval '1 day' where owner_id = '83000000-0000-4000-8000-000000000001' and app = 'notes';
  update public.entitlements set status = 'cancelled' where owner_id = '83000000-0000-4000-8000-000000000001' and app = 'notes';
  if (select updated_at < now() - interval '1 hour' from public.entitlements where owner_id = '83000000-0000-4000-8000-000000000001' and app = 'notes') then
    raise exception 'updated_at not refreshed';
  end if;

  -- Hosting never gets a row here (its plan lives in billing_accounts); junk is refused.
  begin
    insert into public.entitlements(owner_id, app) values ('83000000-0000-4000-8000-000000000001', 'hosting');
    raise exception 'hosting row accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.entitlements(owner_id, app, plan) values ('83000000-0000-4000-8000-000000000002', 'notes', 'Plus Plan!');
    raise exception 'bad plan name accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.entitlements(owner_id, app, status) values ('83000000-0000-4000-8000-000000000002', 'notes', 'paused');
    raise exception 'bad status accepted';
  exception when check_violation then null;
  end;

  -- Deleting the account removes its entitlements.
  delete from auth.users where id = '83000000-0000-4000-8000-000000000001';
  if exists (select 1 from public.entitlements where owner_id = '83000000-0000-4000-8000-000000000001') then
    raise exception 'entitlements kept after account deletion';
  end if;
end $$;
rollback;
