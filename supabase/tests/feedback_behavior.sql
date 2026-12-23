begin;
insert into auth.users(id, email, aud, role)
values ('86000000-0000-4000-8000-000000000001', 'fb-a@example.invalid', 'authenticated', 'authenticated'),
       ('86000000-0000-4000-8000-000000000002', 'fb-b@example.invalid', 'authenticated', 'authenticated'),
       ('86000000-0000-4000-8000-000000000003', 'fb-admin@example.invalid', 'authenticated', 'authenticated');
insert into public.billing_accounts(owner_id, is_super_admin) values ('86000000-0000-4000-8000-000000000003', true)
on conflict (owner_id) do update set is_super_admin = true;

-- Closed to the Data API; only the server role can call the functions.
do $$ begin
  if has_table_privilege('anon', 'public.feedback_comments', 'SELECT')
    or has_table_privilege('authenticated', 'public.feedback_comments', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated', 'public.feedback_ratings', 'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('tagworks_ingest', 'public.feedback_comments', 'SELECT') then
    raise exception 'feedback tables must not be readable directly';
  end if;
  if has_function_privilege('authenticated', 'public.feedback_comment(uuid, text, text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.feedback_get(text, uuid, integer)', 'EXECUTE')
    or has_function_privilege('anon', 'public.admin_list_feedback(uuid, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.feedback_get(text, uuid, integer)', 'EXECUTE')
    or not has_function_privilege('tagworks_ingest', 'public.feedback_comment(uuid, text, text)', 'EXECUTE') then
    raise exception 'wrong grants on feedback functions';
  end if;
end $$;

do $$
declare
  a constant uuid := '86000000-0000-4000-8000-000000000001';
  b constant uuid := '86000000-0000-4000-8000-000000000002';
  admin constant uuid := '86000000-0000-4000-8000-000000000003';
  p constant text := 'labs/sql-test-page';
  first_id uuid;
  state jsonb;
  n integer;
begin
  state := public.feedback_get(p, null, 20);
  if state->>'average' is not null or (state->>'ratings')::int <> 0 or state->'comments' <> '[]'::jsonb or state->>'code' is not null then
    raise exception 'empty page wrong: %', state;
  end if;

  -- One rating each: rating again replaces it, null takes it back.
  perform public.feedback_rate(a, p, 5);
  perform public.feedback_rate(a, p, 4);
  perform public.feedback_rate(b, p, 1);
  state := public.feedback_get(p, a, 20);
  if (state->>'ratings')::int <> 2 or (state->>'average')::numeric <> 2.5 or (state->>'mine')::int <> 4 then raise exception 'ratings wrong: %', state; end if;
  perform public.feedback_rate(b, p, null);
  if (public.feedback_get(p, b, 20)->>'ratings')::int <> 1 then raise exception 'rating not taken back'; end if;
  begin
    perform public.feedback_rate(a, p, 6);
    raise exception 'six stars accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.feedback_rate(a, 'admin/secret', 5);
    raise exception 'unknown section accepted';
  exception when check_violation then null;
  end;

  -- Comments: names, own flags, no e-mail or account id in what the page gets.
  perform public.set_public_username(b, 'fb-sql-test');
  first_id := public.feedback_comment(a, p, '  <b>hello</b>  ');
  perform public.feedback_comment(b, p, 'second');
  state := public.feedback_get(p, a, 20);
  if (state->>'total')::int <> 2 then raise exception 'comment count wrong'; end if;
  select count(*) into n from jsonb_array_elements(state->'comments') c
  where (c->>'body' = '<b>hello</b>' and (c->>'mine')::boolean and (c->>'canDelete')::boolean and (c->>'stars')::int = 4 and c->>'username' is null)
     or (c->>'body' = 'second' and not (c->>'mine')::boolean and not (c->>'canDelete')::boolean and c->>'username' = 'fb-sql-test');
  if n <> 2 then raise exception 'comments wrong: %', state; end if;
  if state::text like '%example.invalid%' or state::text like '%86000000%' then raise exception 'private data in page feedback: %', state; end if;
  if jsonb_array_length(public.feedback_get(p, null, 1)->'comments') <> 1 then raise exception 'limit ignored'; end if;
  begin
    perform public.feedback_comment(a, p, '   ');
    raise exception 'empty comment accepted';
  exception when check_violation then null;
  end;

  -- Only the writer or the super admin deletes.
  if public.feedback_delete_comment(b, first_id) then raise exception 'deleted someone else''s comment'; end if;
  if not public.feedback_delete_comment(a, first_id) then raise exception 'could not delete own comment'; end if;
  first_id := public.feedback_comment(a, p, 'again');
  if not (public.feedback_get(p, admin, 20)->'comments'->0->>'canDelete')::boolean then raise exception 'admin cannot delete'; end if;
  if not public.feedback_delete_comment(admin, first_id) then raise exception 'admin delete failed'; end if;

  -- Five comments in ten minutes, then wait.
  for i in 1..5 loop perform public.feedback_comment(a, p, 'n' || i); end loop;
  begin
    perform public.feedback_comment(a, p, 'sixth');
    raise exception 'sixth comment accepted';
  exception when sqlstate 'TW429' then null;
  end;

  -- Admin lists are for the super admin.
  begin
    perform public.admin_list_feedback(a, 10);
    raise exception 'member listed feedback';
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from public.admin_list_feedback(admin, 100) l where l.page = p and l.email like 'fb-%';
  if n <> 6 then raise exception 'admin list wrong: %', n; end if;
  select count(*) into n from public.admin_feedback_ratings(admin) r where r.page = p and r.average = 4 and r.ratings = 1;
  if n <> 1 then raise exception 'admin ratings wrong'; end if;

  -- Deleting the account removes its feedback.
  delete from auth.users where id = a;
  state := public.feedback_get(p, null, 20);
  if (state->>'ratings')::int <> 0 or (state->>'total')::int <> 1 then raise exception 'feedback kept after account deletion: %', state; end if;
end $$;

rollback;
