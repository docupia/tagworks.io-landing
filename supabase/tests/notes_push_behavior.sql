begin;
-- Grants: only the trusted server role may call the functions or touch the tables.
do $$ begin
  if has_table_privilege('anon', 'public.notes_push_subscriptions', 'SELECT')
    or has_table_privilege('authenticated', 'public.notes_push_reminders', 'SELECT')
    or has_function_privilege('anon', 'public.notes_push_sync(text,text,text,text,text,jsonb)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.notes_push_claim_due(integer,interval)', 'EXECUTE') then
    raise exception 'Notes push must not be reachable through the Data API';
  end if;
  if not has_function_privilege('tagworks_ingest', 'public.notes_push_sync(text,text,text,text,text,jsonb)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.notes_push_claim_due(integer,interval)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.notes_push_report(uuid,boolean,boolean)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.notes_push_unsubscribe(text,text)', 'EXECUTE') then
    raise exception 'tagworks_ingest needs the notes push functions';
  end if;
end $$;

-- The server role can call the functions but cannot read the tables directly.
-- (Checked with privilege functions: the Supabase SQL editor's postgres role
-- cannot SET ROLE tagworks_ingest.)
do $$ begin
  if has_table_privilege('tagworks_ingest', 'public.notes_push_subscriptions', 'SELECT')
    or has_table_privilege('tagworks_ingest', 'public.notes_push_reminders', 'SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'tagworks_ingest must use the functions, not the tables';
  end if;
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'notes\_push\_%' and not p.prosecdef
  ) then
    raise exception 'notes push functions must be SECURITY DEFINER';
  end if;
end $$;

do $$
declare
  p256 text := repeat('B', 87);
  au text := repeat('a', 22);
  ep text := 'https://fcm.googleapis.com/fcm/send/test-endpoint';
  hash_a text := repeat('a', 64);
  hash_b text := repeat('b', 64);
  result text;
  claimed record;
  n integer;
begin
  -- First sync creates the subscription and its reminders.
  result := public.notes_push_sync(ep, p256, au, hash_a, 'ko', jsonb_build_array(
    jsonb_build_object('key', 'n1|2026-12-10 15:00', 'fireAt', (now() - interval '1 minute')::text),
    jsonb_build_object('key', 'n2|2026-12-11 10:30', 'fireAt', (now() + interval '1 day')::text),
    jsonb_build_object('key', 'n3|2026-12-09 09:00', 'fireAt', (now() - interval '1 hour')::text)
  ));
  if result <> 'ok' then raise exception 'first sync: %', result; end if;

  -- Another token cannot take over the endpoint.
  if public.notes_push_sync(ep, p256, au, hash_b, 'en', '[]'::jsonb) <> 'forbidden' then
    raise exception 'endpoint takeover allowed';
  end if;
  if public.notes_push_sync(ep, p256, au, hash_a, 'en', (select jsonb_agg(jsonb_build_object('key', 'k' || i, 'fireAt', now()::text)) from generate_series(1, 201) i)) <> 'invalid' then
    raise exception 'more than 200 reminders accepted';
  end if;

  -- Claim: n1 is due, n2 is in the future, n3 is too late (dropped unsent).
  n := 0;
  for claimed in select * from public.notes_push_claim_due() loop
    n := n + 1;
    if claimed.endpoint <> ep or claimed.lang <> 'ko' then raise exception 'wrong subscription row'; end if;
    if jsonb_array_length(claimed.reminders) <> 1 or claimed.reminders -> 0 ->> 'key' <> 'n1|2026-12-10 15:00' then
      raise exception 'wrong due reminders: %', claimed.reminders;
    end if;
  end loop;
  if n <> 1 then raise exception 'expected one browser to notify, got %', n; end if;
  if exists (select 1 from public.notes_push_claim_due()) then raise exception 'reminder sent twice'; end if;

  -- Re-sync with the same time keeps it sent; moving the time makes it due again.
  result := public.notes_push_sync(ep, p256, au, hash_a, 'ko', jsonb_build_array(
    jsonb_build_object('key', 'n1|2026-12-10 15:00', 'fireAt', (select fire_at from public.notes_push_reminders where reminder_key = 'n1|2026-12-10 15:00')::text),
    jsonb_build_object('key', 'n2|2026-12-11 10:30', 'fireAt', (now() - interval '30 seconds')::text)
  ));
  if result <> 'ok' then raise exception 'second sync: %', result; end if;
  if exists (select 1 from public.notes_push_reminders where reminder_key like 'n3|%') then raise exception 'removed reminder kept'; end if;
  select count(*) into n from public.notes_push_claim_due() c, jsonb_array_elements(c.reminders) r where r ->> 'key' = 'n2|2026-12-11 10:30';
  if n <> 1 then raise exception 'moved reminder not sent'; end if;
  select count(*) into n from public.notes_push_reminders where sent_at is null;
  if n <> 0 then raise exception 'unexpected unsent reminders'; end if;

  -- Failures: five in a row drop the subscription; 404/410 drops it at once.
  for n in 1..4 loop
    perform public.notes_push_report((select id from public.notes_push_subscriptions where endpoint = ep), false, false);
  end loop;
  perform public.notes_push_report((select id from public.notes_push_subscriptions where endpoint = ep), true, false);
  if (select failures from public.notes_push_subscriptions where endpoint = ep) <> 0 then raise exception 'success did not reset failures'; end if;
  perform public.notes_push_report((select id from public.notes_push_subscriptions where endpoint = ep), false, true);
  if exists (select 1 from public.notes_push_subscriptions where endpoint = ep) then raise exception 'gone subscription kept'; end if;
  if exists (select 1 from public.notes_push_reminders) then raise exception 'reminders not cascaded'; end if;

  -- Unsubscribe needs the right token.
  perform public.notes_push_sync(ep, p256, au, hash_a, 'en', '[]'::jsonb);
  if public.notes_push_unsubscribe(ep, hash_b) then raise exception 'unsubscribed with the wrong token'; end if;
  if not public.notes_push_unsubscribe(ep, hash_a) then raise exception 'unsubscribe failed'; end if;
end $$;

-- Constraints reject junk.
do $$ begin
  begin
    perform public.notes_push_sync('http://evil.example/x', repeat('B', 87), repeat('a', 22), repeat('a', 64), 'ko', '[]'::jsonb);
    raise exception 'plain http endpoint accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.notes_push_sync('https://fcm.googleapis.com/fcm/send/x', repeat('B', 87), repeat('a', 22), repeat('a', 64), 'xx', '[]'::jsonb);
    raise exception 'unknown language accepted';
  exception when check_violation then null;
  end;
end $$;
rollback;
