-- Behavior of public.accountbook_sync and public.healthroutine_sync
-- (supabase/migrations/202612170001_accountbook_healthroutine_sync.sql).
-- Run with: psql "$SUPABASE_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/accountbook_healthroutine_sync_behavior.sql
begin;
insert into auth.users(id, email, aud, role)
values ('84200000-0000-4000-8000-000000000001', 'sync-a@example.invalid', 'authenticated', 'authenticated'),
       ('84200000-0000-4000-8000-000000000002', 'sync-b@example.invalid', 'authenticated', 'authenticated');

-- Closed to the Data API; only the server role can call the functions.
do $$ begin
  if has_table_privilege('anon', 'public.accountbook_records', 'SELECT')
    or has_table_privilege('authenticated', 'public.healthroutine_records', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.accountbook_records', 'SELECT')
    or has_function_privilege('anon', 'public.accountbook_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.healthroutine_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.accountbook_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.healthroutine_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE') then
    raise exception 'wrong grants on everyday app sync';
  end if;
end $$;

do $$
declare
  a constant uuid := '84200000-0000-4000-8000-000000000001';
  b constant uuid := '84200000-0000-4000-8000-000000000002';
  result jsonb;
  c1 bigint;
  n integer;
begin
  -- Device 1 uploads settings and an entry.
  result := public.accountbook_sync(a, 0, '[
    {"id":"settings","data":{"startBalance":100,"startDate":"2026-12-01","miscBudget":0},"updatedAt":"2026-12-16T01:00:00.000Z","deleted":false},
    {"id":"entry:e1","data":{"id":"e1","date":"2026-12-02","kind":"expense","amount":5,"memo":""},"updatedAt":"2026-12-16T01:00:00.000Z","deleted":false}
  ]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 2 or jsonb_array_length(result->'changes') <> 2 or (result->>'more')::boolean
    or jsonb_array_length(result->'current') <> 0 then
    raise exception 'upload failed: %', result;
  end if;
  c1 := (result->>'cursor')::bigint;

  -- Device 2 imports with the old stamp: its settings lose to the account's, its own entry is added.
  result := public.accountbook_sync(a, 0, '[
    {"id":"settings","data":{"startBalance":999,"startDate":"2026-11-01","miscBudget":1},"updatedAt":"2000-01-01T00:00:00.000Z","deleted":false},
    {"id":"entry:e2","data":{"id":"e2","date":"2026-12-03","kind":"income","amount":7,"memo":""},"updatedAt":"2000-01-01T00:00:00.000Z","deleted":false}
  ]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 1 or jsonb_array_length(result->'changes') <> 3
    or result->'current'->0->>'id' <> 'settings' or (result->'current'->0->'data'->>'startBalance')::int <> 100 then
    raise exception 'import merge failed: %', result;
  end if;

  -- Delete e1 at 02:00; an older edit of e1 (from an offline device) does not bring it back.
  result := public.accountbook_sync(a, c1, '[{"id":"entry:e1","data":null,"updatedAt":"2026-12-16T02:00:00.000Z","deleted":true}]'::jsonb, 100, 500);
  result := public.accountbook_sync(a, 0, '[{"id":"entry:e1","data":{"id":"e1","date":"2026-12-02","kind":"expense","amount":6,"memo":""},"updatedAt":"2026-12-16T01:30:00.000Z","deleted":false}]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 0 or not (result->'current'->0->>'deleted')::boolean then
    raise exception 'deleted record came back: %', result;
  end if;
  select count(*) into n from public.accountbook_records where owner_id = a and record_id = 'entry:e1' and deleted_at is not null and payload is null;
  if n <> 1 then raise exception 'tombstone missing'; end if;
  -- A newer edit after the deletion is a real re-creation.
  result := public.accountbook_sync(a, 0, '[{"id":"entry:e1","data":{"id":"e1","date":"2026-12-02","kind":"expense","amount":8,"memo":""},"updatedAt":"2026-12-16T03:00:00.000Z","deleted":false}]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 1 then raise exception 'newer edit refused: %', result; end if;

  -- Sending the same change twice (a retry) changes nothing and duplicates nothing.
  result := public.accountbook_sync(a, 0, '[{"id":"entry:e1","data":{"id":"e1","date":"2026-12-02","kind":"expense","amount":8,"memo":""},"updatedAt":"2026-12-16T03:00:00.000Z","deleted":false}]'::jsonb, 100, 500);
  select count(*) into n from public.accountbook_records where owner_id = a;
  if (result->>'applied')::int <> 0 or n <> 3 then raise exception 'retry duplicated: % rows %', result, n; end if;

  -- Paging: one row per page, the cursor moves and more is reported.
  result := public.accountbook_sync(a, 0, '[]'::jsonb, 100, 1);
  if jsonb_array_length(result->'changes') <> 1 or not (result->>'more')::boolean then raise exception 'paging: %', result; end if;

  -- Limit: a new live record over max_records is rejected, deletions are always taken.
  result := public.accountbook_sync(a, 0, '[{"id":"entry:e9","data":{"id":"e9","date":"2026-12-02","kind":"expense","amount":1,"memo":""},"updatedAt":"2026-12-16T04:00:00.000Z","deleted":false}]'::jsonb, 3, 500);
  if result->'rejected'->0->>'reason' <> 'limit' then raise exception 'limit: %', result; end if;

  -- Invalid items are rejected one by one.
  result := public.accountbook_sync(a, 0, '[{"id":"","data":{},"updatedAt":"2026-12-16T04:00:00.000Z"},{"id":"x","updatedAt":"not a time"},{"id":"y","data":null,"updatedAt":"2026-12-16T04:00:00.000Z"}]'::jsonb, 100, 500);
  if jsonb_array_length(result->'rejected') <> 3 or (result->>'applied')::int <> 0 then raise exception 'invalid: %', result; end if;

  -- Accounts are apart: B sees nothing of A.
  result := public.accountbook_sync(b, 0, '[]'::jsonb, 100, 500);
  if jsonb_array_length(result->'changes') <> 0 then raise exception 'account leak: %', result; end if;

  -- Apps are apart: Health Routine has its own table; A's account book rows are not there.
  result := public.healthroutine_sync(a, 0, '[{"id":"weight:2026-12-16","data":{"kg":72.4},"updatedAt":"2026-12-16T01:00:00.000Z","deleted":false}]'::jsonb, 100, 500);
  if jsonb_array_length(result->'changes') <> 1 or result->'changes'->0->>'id' <> 'weight:2026-12-16' then raise exception 'app leak: %', result; end if;
  select count(*) into n from public.accountbook_records where record_id like 'weight:%';
  if n <> 0 then raise exception 'health record in account book table'; end if;

  -- Deleting the user removes their records.
  delete from auth.users where id = a;
  select count(*) into n from public.accountbook_records where owner_id = a;
  if n <> 0 then raise exception 'records left after account deletion'; end if;
  select count(*) into n from public.healthroutine_records where owner_id = a;
  if n <> 0 then raise exception 'records left after account deletion'; end if;
end $$;

-- Bad requests are refused as a whole.
do $$ begin
  begin
    perform public.accountbook_sync('84200000-0000-4000-8000-000000000002', -1, '[]'::jsonb, 100, 500);
    raise exception 'negative cursor accepted';
  exception when sqlstate '22023' then null;
  end;
end $$;

rollback;
