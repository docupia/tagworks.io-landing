-- Behavior of public.subscriptions_sync (supabase/migrations/202701010001_subscriptions_sync.sql).
-- Run with: psql "$SUPABASE_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/subscriptions_sync_behavior.sql
begin;
insert into auth.users(id, email, aud, role)
values ('84300000-0000-4000-8000-000000000001', 'subs-a@example.invalid', 'authenticated', 'authenticated'),
       ('84300000-0000-4000-8000-000000000002', 'subs-b@example.invalid', 'authenticated', 'authenticated');

do $$ begin
  if has_table_privilege('anon', 'public.subscriptions_records', 'SELECT')
    or has_table_privilege('authenticated', 'public.subscriptions_records', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.subscriptions_records', 'SELECT')
    or has_function_privilege('anon', 'public.subscriptions_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.subscriptions_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.subscriptions_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or not (select relrowsecurity from pg_class where oid = 'public.subscriptions_records'::regclass) then
    raise exception 'wrong grants on subscriptions sync';
  end if;
end $$;

do $$
declare
  a constant uuid := '84300000-0000-4000-8000-000000000001';
  b constant uuid := '84300000-0000-4000-8000-000000000002';
  result jsonb;
  n integer;
begin
  result := public.subscriptions_sync(a, 0, '[
    {"id":"settings","data":{"base":"KRW","rates":{"USD":1400}},"updatedAt":"2026-12-16T01:00:00.000Z","deleted":false},
    {"id":"sub:s1","data":{"id":"s1","name":"Netflix","amount":17000},"updatedAt":"2026-12-16T01:00:00.000Z","deleted":false}
  ]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 2 or jsonb_array_length(result->'changes') <> 2 or (result->>'more')::boolean then raise exception 'upload: %', result; end if;

  -- An older edit loses and the account's copy comes back.
  result := public.subscriptions_sync(a, 0, '[{"id":"sub:s1","data":{"id":"s1","name":"Old","amount":1},"updatedAt":"2000-01-01T00:00:00.000Z","deleted":false}]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 0 or result->'current'->0->'data'->>'name' <> 'Netflix' then raise exception 'older edit won: %', result; end if;

  -- A deletion stays as a tombstone; an older edit does not bring it back.
  perform public.subscriptions_sync(a, 0, '[{"id":"sub:s1","data":null,"updatedAt":"2026-12-16T02:00:00.000Z","deleted":true}]'::jsonb, 100, 500);
  result := public.subscriptions_sync(a, 0, '[{"id":"sub:s1","data":{"id":"s1"},"updatedAt":"2026-12-16T01:30:00.000Z","deleted":false}]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 0 or not (result->'current'->0->>'deleted')::boolean then raise exception 'deleted record came back: %', result; end if;

  result := public.subscriptions_sync(a, 0, '[{"id":"sub:s2","data":{"id":"s2"},"updatedAt":"2026-12-16T04:00:00.000Z","deleted":false}]'::jsonb, 1, 500);
  if result->'rejected'->0->>'reason' <> 'limit' then raise exception 'limit: %', result; end if;

  result := public.subscriptions_sync(b, 0, '[]'::jsonb, 100, 500);
  if jsonb_array_length(result->'changes') <> 0 then raise exception 'account leak: %', result; end if;

  delete from auth.users where id = a;
  select count(*) into n from public.subscriptions_records where owner_id = a;
  if n <> 0 then raise exception 'records left after account deletion'; end if;
end $$;

do $$ begin
  begin
    perform public.subscriptions_sync('84300000-0000-4000-8000-000000000002', -1, '[]'::jsonb, 100, 500);
    raise exception 'negative cursor accepted';
  exception when sqlstate '22023' then null;
  end;
end $$;
rollback;
