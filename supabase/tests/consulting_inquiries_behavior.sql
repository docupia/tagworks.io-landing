begin;
insert into auth.users(id, email, aud, role)
values ('86000000-0000-4000-8000-000000000001', 'consult-a@example.invalid', 'authenticated', 'authenticated'),
       ('86000000-0000-4000-8000-000000000003', 'consult-admin@example.invalid', 'authenticated', 'authenticated');
insert into public.billing_accounts(owner_id, is_super_admin) values ('86000000-0000-4000-8000-000000000003', true)
on conflict (owner_id) do update set is_super_admin = true;

do $$ begin
  if has_table_privilege('anon', 'public.consulting_inquiries', 'SELECT')
    or has_table_privilege('authenticated', 'public.consulting_inquiries', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.consulting_inquiries', 'SELECT') then
    raise exception 'consulting_inquiries must not be readable directly';
  end if;
  if has_function_privilege('anon', 'public.submit_consulting_inquiry(uuid, text, text, text, text, text, text)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.submit_consulting_inquiry(uuid, text, text, text, text, text, text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.admin_list_consulting_inquiries(uuid, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.admin_list_consulting_inquiries(uuid, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.admin_update_consulting_inquiry(uuid, uuid, text, text)', 'EXECUTE') then
    raise exception 'wrong grants on consulting functions';
  end if;
end $$;

do $$
declare
  a constant uuid := '86000000-0000-4000-8000-000000000001';
  admin constant uuid := '86000000-0000-4000-8000-000000000003';
  first_id uuid;
  row record;
  n integer;
begin
  -- Anonymous inquiry: trimmed, email lower-cased, empty company becomes null.
  first_id := public.submit_consulting_inquiry(null, ' 홍길동 ', ' Hong@Example.invalid ', '  ', 'integration', ' 결제 연동 ', 'ko');
  select * into row from public.admin_list_consulting_inquiries(admin, 100) where id = first_id;
  if row.name <> '홍길동' or row.email <> 'hong@example.invalid' or row.company is not null
    or row.message <> '결제 연동' or row.status <> 'new' then
    raise exception 'submit failed: %', row;
  end if;

  -- Five a day per email (case-insensitive); the sixth is refused.
  for n in 1..4 loop
    perform public.submit_consulting_inquiry(null, 'Hong', 'HONG@example.invalid', 'Co', 'ai', 'again', 'ko');
  end loop;
  begin
    perform public.submit_consulting_inquiry(null, 'Hong', 'hong@example.invalid', null, 'ai', 'sixth', 'ko');
    raise exception 'sixth inquiry was accepted';
  exception when sqlstate 'P0429' then null;
  end;

  -- And five a day per signed-in account, whatever email is typed.
  for n in 1..5 loop
    perform public.submit_consulting_inquiry(a, 'A', format('a%s@example.invalid', n), null, 'automation', 'x', 'en');
  end loop;
  begin
    perform public.submit_consulting_inquiry(a, 'A', 'a9@example.invalid', null, 'automation', 'x', 'en');
    raise exception 'account limit not applied';
  exception when sqlstate 'P0429' then null;
  end;

  -- Bad topic is rejected by the table.
  begin
    perform public.submit_consulting_inquiry(null, 'B', 'b@example.invalid', null, 'crypto', 'x', 'en');
    raise exception 'bad topic accepted';
  exception when check_violation then null;
  end;

  -- Only the super admin lists and updates.
  begin
    perform * from public.admin_list_consulting_inquiries(a, 10);
    raise exception 'non-admin listed inquiries';
  exception when insufficient_privilege then null;
  end;
  perform public.admin_update_consulting_inquiry(admin, first_id, 'call', '  12월 12일 통화 ');
  select * into row from public.admin_list_consulting_inquiries(admin, 100) where id = first_id;
  if row.status <> 'call' or row.admin_note <> '12월 12일 통화' then raise exception 'update failed: %', row; end if;
  begin
    perform public.admin_update_consulting_inquiry(admin, gen_random_uuid(), 'call', null);
    raise exception 'update of a missing inquiry succeeded';
  exception when sqlstate 'P0002' then null;
  end;

  -- Closed ones sort after open ones.
  perform public.admin_update_consulting_inquiry(admin, first_id, 'closed', null);
  select count(*) into n from public.admin_list_consulting_inquiries(admin, 100);
  select * into row from public.admin_list_consulting_inquiries(admin, 100) offset n - 1 limit 1;
  if row.id <> first_id then raise exception 'closed inquiry not last'; end if;
end $$;

rollback;
