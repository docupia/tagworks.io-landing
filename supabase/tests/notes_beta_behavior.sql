begin;
insert into auth.users(id, email, aud, role)
values ('85000000-0000-4000-8000-000000000001', 'beta-a@example.invalid', 'authenticated', 'authenticated'),
       ('85000000-0000-4000-8000-000000000002', 'beta-b@example.invalid', 'authenticated', 'authenticated'),
       ('85000000-0000-4000-8000-000000000003', 'beta-admin@example.invalid', 'authenticated', 'authenticated');
insert into public.billing_accounts(owner_id, is_super_admin) values ('85000000-0000-4000-8000-000000000003', true)
on conflict (owner_id) do update set is_super_admin = true;

-- Closed to the Data API; only the server role can call the functions.
-- (Checked with privilege functions: the SQL editor's postgres role cannot SET ROLE tagworks_ingest.)
do $$ begin
  if has_table_privilege('anon', 'public.notes_beta_applications', 'SELECT')
    or has_table_privilege('authenticated', 'public.notes_beta_applications', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.notes_beta_applications', 'SELECT') then
    raise exception 'notes_beta_applications must not be readable directly';
  end if;
  if has_function_privilege('authenticated', 'public.notes_beta_apply(uuid, text[], text, text)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.notes_beta_apply(uuid, text[], text, text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.admin_decide_notes_beta(uuid, uuid, text, text)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.admin_decide_notes_beta(uuid, uuid, text, text)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.admin_list_notes_beta(uuid, integer)', 'EXECUTE') then
    raise exception 'wrong grants on notes beta functions';
  end if;
end $$;

do $$
declare
  a constant uuid := '85000000-0000-4000-8000-000000000001';
  b constant uuid := '85000000-0000-4000-8000-000000000002';
  admin constant uuid := '85000000-0000-4000-8000-000000000003';
  row record;
  n integer;
begin
  -- Apply, then edit while open (devices are de-duplicated and sorted).
  if public.notes_beta_apply(a, array['mac', 'iphone', 'mac'], ' 일정 관리 ', 'ko') <> 'applied' then raise exception 'apply failed'; end if;
  perform public.notes_beta_apply(a, array['android'], '가계부', 'ko');
  select * into row from public.notes_beta_get(a);
  if row.devices <> array['android'] or row.use_case <> '가계부' or row.status <> 'applied' then raise exception 'edit failed: %', row; end if;
  perform public.notes_beta_apply(b, array['windows'], 'notes', 'en');

  -- Bad input is refused by the table.
  begin
    perform public.notes_beta_apply(b, array['toaster'], 'x', 'en');
    raise exception 'unknown device accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.notes_beta_apply(b, array['mac'], '   ', 'en');
    raise exception 'empty use case accepted';
  exception when check_violation then null;
  end;

  -- Only a super admin may list or decide.
  begin
    perform public.admin_list_notes_beta(a, 10);
    raise exception 'non-admin listed applications';
  exception when others then
    if sqlerrm = 'non-admin listed applications' then raise; end if;
  end;
  select count(*) into n from public.admin_list_notes_beta(admin, 10) l where l.owner_id in (a, b);
  if n <> 2 then raise exception 'admin list wrong: %', n; end if;
  select l.email into row from public.admin_list_notes_beta(admin, 10) l where l.owner_id = a;
  if row.email <> 'beta-a@example.invalid' then raise exception 'admin list email wrong'; end if;

  -- Selecting records the beta-tester entitlement; the applicant can no longer edit.
  perform public.admin_decide_notes_beta(admin, a, 'selected', '1차 선정');
  select * into row from public.get_app_entitlements(a);
  if row.app <> 'notes' or row.plan <> 'beta-tester' or row.source <> 'promo' then raise exception 'entitlement missing: %', row; end if;
  if public.notes_beta_apply(a, array['mac'], 'changed', 'ko') <> 'selected' then raise exception 'selected application was reopened'; end if;
  if public.notes_beta_withdraw(a) is not null then raise exception 'selected application was withdrawn'; end if;
  select * into row from public.notes_beta_get(a);
  if row.use_case <> '가계부' or row.decided_at is null then raise exception 'selected application changed: %', row; end if;

  -- Moving away from selected removes the entitlement, but never a paid Notes plan.
  perform public.admin_decide_notes_beta(admin, a, 'declined', null);
  select count(*) into n from public.entitlements where owner_id = a;
  if n <> 0 then raise exception 'beta entitlement kept after decline'; end if;
  insert into public.entitlements(owner_id, app, plan, source) values (b, 'notes', 'plus', 'paypal');
  perform public.admin_decide_notes_beta(admin, b, 'selected', null);
  select plan into row from public.entitlements where owner_id = b and app = 'notes';
  if row.plan <> 'plus' then raise exception 'paid plan overwritten'; end if;
  perform public.admin_decide_notes_beta(admin, b, 'declined', null);
  select count(*) into n from public.entitlements where owner_id = b and plan = 'plus';
  if n <> 1 then raise exception 'paid plan removed'; end if;

  begin
    perform public.admin_decide_notes_beta(admin, a, 'maybe', null);
    raise exception 'bad status accepted';
  exception when sqlstate '22023' then null;
  end;

  -- Withdraw an open application, then apply again.
  perform public.admin_decide_notes_beta(admin, a, 'applied', null);
  if not public.notes_beta_withdraw(a) then raise exception 'withdraw failed'; end if;
  if public.notes_beta_apply(a, array['mac'], 'again', 'ko') <> 'applied' then raise exception 're-apply failed'; end if;

  -- Deleting the account removes the application.
  delete from auth.users where id = a;
  select count(*) into n from public.notes_beta_applications where owner_id = a;
  if n <> 0 then raise exception 'application kept after account deletion'; end if;
end $$;

rollback;
