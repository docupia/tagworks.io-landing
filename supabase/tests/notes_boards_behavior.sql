begin;
insert into auth.users(id, email, aud, role)
values ('84100000-0000-4000-8000-000000000001', 'notes-boards-a@example.invalid', 'authenticated', 'authenticated'),
       ('84100000-0000-4000-8000-000000000002', 'notes-boards-b@example.invalid', 'authenticated', 'authenticated');

-- Closed to the Data API; only the server role can call the function.
do $$ begin
  if has_table_privilege('anon', 'public.notes_boards', 'SELECT')
    or has_table_privilege('authenticated', 'public.notes_board_cards', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.notes_boards', 'SELECT')
    or has_function_privilege('anon', 'public.notes_boards_sync(uuid, bigint, jsonb, jsonb, integer, integer)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.notes_boards_sync(uuid, bigint, jsonb, jsonb, integer, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.notes_boards_sync(uuid, bigint, jsonb, jsonb, integer, integer)', 'EXECUTE') then
    raise exception 'wrong grants on notes boards';
  end if;
end $$;

do $$
declare
  a constant uuid := '84100000-0000-4000-8000-000000000001';
  b constant uuid := '84100000-0000-4000-8000-000000000002';
  result jsonb;
  first_cursor bigint;
  n integer;
begin
  -- Device 1 makes a board and puts a note on it.
  result := public.notes_boards_sync(a, 0,
    '[{"id":"b1","name":"업무","createdAt":"2026-12-16T01:00:00.000Z","updatedAt":"2026-12-16T01:00:00.000Z"}]'::jsonb,
    '[{"noteId":"n1","boardId":"b1","status":"todo","updatedAt":"2026-12-16T01:00:00.000Z"}]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 2 or jsonb_array_length(result->'boards') <> 1 or jsonb_array_length(result->'cards') <> 1
    or result->'boards'->0->>'name' <> '업무' or result->'cards'->0->>'status' <> 'todo'
    or result->'cards'->0->>'updatedAt' <> '2026-12-16T01:00:00.000Z' or (result->>'more')::boolean then
    raise exception 'upload failed: %', result;
  end if;
  first_cursor := (result->>'cursor')::bigint;

  -- Device 2 renames the board and moves the card; device 1 pulls both, under the same ids.
  result := public.notes_boards_sync(a, first_cursor,
    '[{"id":"b1","name":"회사","createdAt":"2026-12-16T01:00:00.000Z","updatedAt":"2026-12-16T02:00:00.000Z"}]'::jsonb,
    '[{"noteId":"n1","boardId":"b1","status":"in_review","updatedAt":"2026-12-16T02:00:00.000Z"}]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 2 or result->'boards'->0->>'name' <> '회사' or result->'cards'->0->>'status' <> 'in_review' then
    raise exception 'rename/move failed: %', result;
  end if;

  -- An older change (device 1 offline) does not win; sending the same card twice never makes two rows.
  result := public.notes_boards_sync(a, (result->>'cursor')::bigint, '[]'::jsonb,
    '[{"noteId":"n1","boardId":"b1","status":"done","updatedAt":"2026-12-16T01:30:00.000Z"},
      {"noteId":"n1","boardId":"b1","status":"in_review","updatedAt":"2026-12-16T02:00:00.000Z"}]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 0 or jsonb_array_length(result->'cards') <> 0 then raise exception 'older change applied: %', result; end if;
  select count(*) into n from public.notes_board_cards c where c.owner_id = a;
  if n <> 1 then raise exception 'duplicate cards: %', n; end if;

  -- The same note on a second board (two board tags) has its own column there.
  result := public.notes_boards_sync(a, (result->>'cursor')::bigint, '[]'::jsonb,
    '[{"noteId":"n1","boardId":"b2","status":"done","updatedAt":"2026-12-16T03:00:00.000Z"}]'::jsonb, 100, 500);
  if (result->>'applied')::int <> 1 or result->'cards'->0->>'boardId' <> 'b2' then raise exception 'second board failed: %', result; end if;
  select count(*) into n from public.notes_board_cards c where c.owner_id = a and c.note_id = 'n1';
  if n <> 2 then raise exception 'expected one card per board: %', n; end if;
  -- A card without a board is refused.
  result := public.notes_boards_sync(a, (result->>'cursor')::bigint, '[]'::jsonb,
    '[{"noteId":"n1","boardId":null,"status":"todo","updatedAt":"2026-12-16T04:00:00.000Z"}]'::jsonb, 100, 500);
  if result->'rejected'->0->>'reason' <> 'invalid' then raise exception 'null board accepted: %', result; end if;

  -- A fresh device pulls everything from 0, one row per board and card, in pages.
  result := public.notes_boards_sync(a, 0, '[]'::jsonb, '[]'::jsonb, 100, 1);
  if jsonb_array_length(result->'boards') + jsonb_array_length(result->'cards') <> 1 or not (result->>'more')::boolean then
    raise exception 'paging failed: %', result;
  end if;
  result := public.notes_boards_sync(a, (result->>'cursor')::bigint, '[]'::jsonb, '[]'::jsonb, 100, 500);
  if jsonb_array_length(result->'boards') + jsonb_array_length(result->'cards') <> 2 or (result->>'more')::boolean then
    raise exception 'paging rest failed: %', result;
  end if;

  -- Invalid items and the board limit are reported per item; other accounts see nothing.
  result := public.notes_boards_sync(a, 0,
    '[{"id":"b2","name":" padded ","updatedAt":"2026-12-16T01:00:00.000Z"},
      {"id":"b3","name":"새 보드","updatedAt":"2026-12-16T01:00:00.000Z"}]'::jsonb,
    '[{"noteId":"n2","boardId":"b1","status":"later","updatedAt":"2026-12-16T01:00:00.000Z"}]'::jsonb, 1, 500);
  if result->'rejected' <> '[{"id":"b2","kind":"board","reason":"invalid"},{"id":"b3","kind":"board","reason":"limit"},{"id":"n2","kind":"card","reason":"invalid"}]'::jsonb then
    raise exception 'rejections wrong: %', result->'rejected';
  end if;
  result := public.notes_boards_sync(b, 0, '[]'::jsonb, '[]'::jsonb, 100, 500);
  if jsonb_array_length(result->'boards') <> 0 or jsonb_array_length(result->'cards') <> 0 then raise exception 'leaked to another account'; end if;
end $$;
rollback;
