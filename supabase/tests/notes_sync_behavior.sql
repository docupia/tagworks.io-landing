begin;
insert into auth.users(id, email, aud, role)
values ('84000000-0000-4000-8000-000000000001', 'notes-sync-a@example.invalid', 'authenticated', 'authenticated'),
       ('84000000-0000-4000-8000-000000000002', 'notes-sync-b@example.invalid', 'authenticated', 'authenticated');

-- Closed to the Data API; only the server role can call the functions.
-- (Checked with privilege functions: the SQL editor's postgres role cannot SET ROLE tagworks_ingest.)
do $$ begin
  if has_table_privilege('anon', 'public.notes_items', 'SELECT')
    or has_table_privilege('authenticated', 'public.notes_items', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.notes_items', 'SELECT') then
    raise exception 'notes_items must not be readable directly';
  end if;
  if has_function_privilege('anon', 'public.notes_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.notes_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.notes_sync(uuid, bigint, jsonb, integer, integer)', 'EXECUTE')
    or has_function_privilege('anon', 'public.notes_sync_summary(uuid)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.notes_sync_summary(uuid)', 'EXECUTE') then
    raise exception 'wrong grants on notes sync functions';
  end if;
end $$;

do $$
declare
  a constant uuid := '84000000-0000-4000-8000-000000000001';
  b constant uuid := '84000000-0000-4000-8000-000000000002';
  result jsonb;
  first_cursor bigint;
  n integer;
begin
  -- Device 1 uploads two notes.
  result := public.notes_sync(a, 0, '[
    {"id":"n1","body":"첫 메모 #여행","tags":["여행","2026-12-10 15:00"],"createdAt":"2026-12-01T00:00:00.000Z","updatedAt":"2026-12-01T00:00:00.000Z"},
    {"id":"n2","body":"둘째","tags":[],"createdAt":"2026-12-02T00:00:00.000Z","updatedAt":"2026-12-02T00:00:00.000Z"}
  ]'::jsonb, 5000, 500);
  if (result->>'applied')::int <> 2 or jsonb_array_length(result->'changes') <> 2 or (result->>'more')::boolean then
    raise exception 'upload failed: %', result;
  end if;
  if result->'changes'->0->>'id' <> 'n1' or result->'changes'->0->'tags' <> '["여행","2026-12-10 15:00"]'::jsonb
    or result->'changes'->0->>'updatedAt' <> '2026-12-01T00:00:00.000Z' then
    raise exception 'wrong row shape: %', result->'changes'->0;
  end if;
  first_cursor := (result->>'cursor')::bigint;

  -- Another account sees nothing.
  result := public.notes_sync(b, 0, '[]', 5000, 500);
  if jsonb_array_length(result->'changes') <> 0 then raise exception 'another account''s notes leaked'; end if;

  -- Nothing new since the cursor.
  result := public.notes_sync(a, first_cursor, '[]', 5000, 500);
  if jsonb_array_length(result->'changes') <> 0 or (result->>'cursor')::bigint <> first_cursor then
    raise exception 'expected no changes: %', result;
  end if;

  -- An older edit loses; an equal one is ignored; a newer one wins and moves the revision.
  result := public.notes_sync(a, first_cursor, '[
    {"id":"n1","body":"older","tags":[],"createdAt":"2026-12-01T00:00:00.000Z","updatedAt":"2026-11-30T00:00:00.000Z"},
    {"id":"n2","body":"same time","tags":[],"createdAt":"2026-12-02T00:00:00.000Z","updatedAt":"2026-12-02T00:00:00.000Z"}
  ]'::jsonb, 5000, 500);
  if (result->>'applied')::int <> 0 or jsonb_array_length(result->'changes') <> 0 then raise exception 'older edit applied: %', result; end if;
  result := public.notes_sync(a, first_cursor, '[
    {"id":"n1","body":"newer","tags":["x"],"createdAt":"2026-12-01T00:00:00.000Z","updatedAt":"2026-12-03T00:00:00.000Z"}
  ]'::jsonb, 5000, 500);
  if (result->>'applied')::int <> 1 or result->'changes'->0->>'body' <> 'newer' or (result->>'cursor')::bigint <= first_cursor then
    raise exception 'newer edit not applied: %', result;
  end if;

  -- Deleting leaves an empty tombstone that other devices pull.
  result := public.notes_sync(a, (result->>'cursor')::bigint, '[{"id":"n2","deleted":true,"updatedAt":"2026-12-04T00:00:00.000Z"}]'::jsonb, 5000, 500);
  if result->'changes'->0->>'id' <> 'n2' or not (result->'changes'->0->>'deleted')::boolean or result->'changes'->0->>'body' <> '' then
    raise exception 'tombstone not returned: %', result;
  end if;
  select notes into n from public.notes_sync_summary(a);
  if n <> 1 then raise exception 'summary should count live notes only, got %', n; end if;

  -- A newer edit brings a deleted note back.
  result := public.notes_sync(a, 0, '[{"id":"n2","body":"back","tags":[],"createdAt":"2026-12-02T00:00:00.000Z","updatedAt":"2026-12-05T00:00:00.000Z"}]'::jsonb, 5000, 500);
  if (result->>'applied')::int <> 1 then raise exception 'restore failed: %', result; end if;

  -- Plan limit: new live notes beyond max_notes are rejected; edits to existing ones still apply.
  result := public.notes_sync(a, 0, '[
    {"id":"n3","body":"over","tags":[],"createdAt":"2026-12-06T00:00:00.000Z","updatedAt":"2026-12-06T00:00:00.000Z"},
    {"id":"n1","body":"edit ok","tags":[],"createdAt":"2026-12-01T00:00:00.000Z","updatedAt":"2026-12-06T00:00:00.000Z"}
  ]'::jsonb, 2, 500);
  if (result->>'applied')::int <> 1 or result->'rejected' <> '[{"id":"n3","reason":"limit"}]'::jsonb then
    raise exception 'limit not enforced: %', result;
  end if;

  -- Invalid items are rejected one by one, the rest still apply.
  result := public.notes_sync(a, 0, jsonb_build_array(
    jsonb_build_object('id', 'big', 'body', repeat('x', 20001), 'tags', '[]'::jsonb, 'updatedAt', '2026-12-07T00:00:00.000Z'),
    jsonb_build_object('id', 'future', 'body', 'x', 'tags', '[]'::jsonb, 'updatedAt', to_char(now() + interval '3 days', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
    jsonb_build_object('id', 'badtags', 'body', 'x', 'tags', '"nope"'::jsonb, 'updatedAt', '2026-12-07T00:00:00.000Z'),
    jsonb_build_object('id', 'longtag', 'body', 'x', 'tags', jsonb_build_array(repeat('t', 61)), 'updatedAt', '2026-12-07T00:00:00.000Z'),
    jsonb_build_object('id', 'baddate', 'body', 'x', 'tags', '[]'::jsonb, 'updatedAt', 'yesterday-ish'),
    jsonb_build_object('id', 'ok', 'body', 'fine', 'tags', '[]'::jsonb, 'updatedAt', '2026-12-07T00:00:00.000Z')
  ), 5000, 500);
  if (result->>'applied')::int <> 1 or jsonb_array_length(result->'rejected') <> 5 then
    raise exception 'invalid items not rejected one by one: %', result;
  end if;

  -- Pages: page_limit rows at a time, with "more" until the end.
  result := public.notes_sync(a, 0, '[]', 5000, 2);
  if jsonb_array_length(result->'changes') <> 2 or not (result->>'more')::boolean then raise exception 'paging failed: %', result; end if;
  result := public.notes_sync(a, (result->>'cursor')::bigint, '[]', 5000, 2);
  if jsonb_array_length(result->'changes') <> 1 or (result->>'more')::boolean then raise exception 'last page wrong: %', result; end if;

  -- Bad requests are refused as a whole.
  begin
    perform public.notes_sync(a, 0, '{}'::jsonb, 5000, 500);
    raise exception 'object body accepted';
  exception when sqlstate '22023' then null;
  end;

  -- Deleting the account removes its notes.
  delete from auth.users where id = a;
  select count(*) into n from public.notes_items where owner_id = a;
  if n <> 0 then raise exception 'notes left after account deletion'; end if;
end $$;

rollback;
