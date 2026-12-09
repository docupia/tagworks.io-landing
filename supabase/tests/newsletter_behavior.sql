begin;
insert into auth.users(id, email, aud, role)
values ('87000000-0000-4000-8000-000000000001', 'news-user@example.invalid', 'authenticated', 'authenticated'),
       ('87000000-0000-4000-8000-000000000003', 'news-admin@example.invalid', 'authenticated', 'authenticated');
insert into public.billing_accounts(owner_id, is_super_admin) values ('87000000-0000-4000-8000-000000000003', true)
on conflict (owner_id) do update set is_super_admin = true;

do $$ begin
  if has_table_privilege('anon', 'public.newsletter_subscribers', 'SELECT')
    or has_table_privilege('authenticated', 'public.newsletter_subscribers', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.newsletter_subscribers', 'SELECT') then
    raise exception 'newsletter_subscribers must not be readable directly';
  end if;
  if has_function_privilege('anon', 'public.newsletter_subscribe(text, text, text, text, text)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.newsletter_subscribe(text, text, text, text, text)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.newsletter_confirm(text)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.newsletter_unsubscribe(text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.admin_export_newsletter(uuid)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.admin_export_newsletter(uuid)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.admin_newsletter_summary(uuid)', 'EXECUTE') then
    raise exception 'wrong grants on newsletter functions';
  end if;
end $$;

do $$
declare
  admin constant uuid := '87000000-0000-4000-8000-000000000003';
  h1 constant text := repeat('a', 64);
  h2 constant text := repeat('b', 64);
  h3 constant text := repeat('c', 64);
  h4 constant text := repeat('d', 64);
  unsub constant text := 'unsubscribe_token_aaaaaaaaaaaaaaaaaaaaaaa';
  row record;
  s record;
begin
  -- New address: pending, normalized, one send counted.
  if public.newsletter_subscribe(' Reader@Example.invalid ', 'ko', h1, unsub, 'home') <> 'send' then raise exception 'subscribe failed'; end if;
  select * into row from public.newsletter_subscribers where email = 'reader@example.invalid';
  if row.status <> 'pending' or row.locale <> 'ko' or row.source <> 'home' or row.confirm_sends <> 1 then raise exception 'bad row %', row; end if;

  -- Unknown token does nothing; pending addresses are not exported.
  if public.newsletter_confirm(h4) is not null then raise exception 'unknown token confirmed'; end if;
  if exists (select 1 from public.admin_export_newsletter(admin)) then raise exception 'pending exported'; end if;

  -- Asking again sends a new token and keeps the unsubscribe token; the old token stops working.
  perform public.newsletter_subscribe('reader@example.invalid', 'en', h2, 'other_token_bbbbbbbbbbbbbbbbbbbbbbbbbbbbb', null);
  select * into row from public.newsletter_subscribers where email = 'reader@example.invalid';
  if row.unsubscribe_token <> unsub or row.confirm_sends <> 2 or row.source <> 'home' or row.locale <> 'en' then raise exception 'resend wrong %', row; end if;
  if public.newsletter_confirm(h1) is not null then raise exception 'old token still works'; end if;

  -- Third send allowed, fourth refused for a day.
  perform public.newsletter_subscribe('reader@example.invalid', 'en', h3, unsub, null);
  begin
    perform public.newsletter_subscribe('reader@example.invalid', 'en', h4, unsub, null);
    raise exception 'fourth send allowed';
  exception when sqlstate 'P0429' then null;
  end;

  -- Confirm with the latest token, once.
  if public.newsletter_confirm(h3) <> 'reader@example.invalid' then raise exception 'confirm failed'; end if;
  if public.newsletter_confirm(h3) is not null then raise exception 'token reused'; end if;
  if public.newsletter_subscribe('reader@example.invalid', 'en', h4, unsub, null) <> 'confirmed' then raise exception 'confirmed should not resend'; end if;
  select * into row from public.admin_export_newsletter(admin);
  if row.email <> 'reader@example.invalid' or row.unsubscribe_token <> unsub then raise exception 'export wrong %', row; end if;

  -- Expired tokens fail.
  perform public.newsletter_subscribe('late@example.invalid', 'en', h4, 'late_token_cccccccccccccccccccccccccccccc', null);
  update public.newsletter_subscribers set confirm_sent_at = confirm_sent_at - interval '8 days' where email = 'late@example.invalid';
  if public.newsletter_confirm(h4) is not null then raise exception 'expired token confirmed'; end if;

  -- Unsubscribe is idempotent; re-subscribing goes through confirmation again.
  if public.newsletter_unsubscribe(unsub) <> 'reader@example.invalid' then raise exception 'unsubscribe failed'; end if;
  if public.newsletter_unsubscribe(unsub) <> 'reader@example.invalid' then raise exception 'second unsubscribe failed'; end if;
  if public.newsletter_unsubscribe('nope_nope_nope_nope_nope_nope_nope_nope') is not null then raise exception 'unknown unsubscribe'; end if;
  select * into s from public.admin_newsletter_summary(admin);
  if s.confirmed <> 0 or s.unsubscribed <> 1 or s.pending <> 1 then raise exception 'summary wrong %', s; end if;
  -- (sends were counted today: three already, so re-subscribing now is limited)
  update public.newsletter_subscribers set confirm_sent_at = confirm_sent_at - interval '2 days' where email = 'reader@example.invalid';
  if public.newsletter_subscribe('reader@example.invalid', 'ko', h1, unsub, 'blog') <> 'send' then raise exception 'resubscribe failed'; end if;
  select * into row from public.newsletter_subscribers where email = 'reader@example.invalid';
  if row.status <> 'pending' or row.unsubscribed_at is not null then raise exception 'resubscribe row %', row; end if;

  -- Admin only.
  begin
    perform * from public.admin_export_newsletter('87000000-0000-4000-8000-000000000001');
    raise exception 'non-admin exported';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
