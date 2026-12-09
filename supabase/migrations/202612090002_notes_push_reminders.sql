-- TagWorks Notes: schedule reminders by web push, 30 minutes before a timed note.
--
-- Notes live on the device (IndexedDB). For a reminder the server only needs
-- when to wake the browser, so it stores:
--   * the browser's push subscription (endpoint + encryption keys), and
--   * reminder keys ("<random note id>|<date tag>") with the time to send.
-- Note text never reaches the server; the service worker looks it up on the
-- device when the push arrives.
--
-- There is no account yet. A subscription is owned by whoever holds the random
-- token the browser generated; only its SHA-256 is stored here.
--
-- Access: tables are closed to the Data API. The trusted server
-- (tagworks_ingest) calls the SECURITY DEFINER functions below.

create table public.notes_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  token_hash text not null,
  lang text not null default 'en',
  failures integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notes_push_endpoint check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  constraint notes_push_p256dh check (p256dh ~ '^[A-Za-z0-9_-]{80,100}=*$'),
  constraint notes_push_auth check (auth ~ '^[A-Za-z0-9_-]{16,32}=*$'),
  constraint notes_push_token_hash check (token_hash ~ '^[0-9a-f]{64}$'),
  constraint notes_push_lang check (lang in ('en', 'ko', 'ja', 'es', 'de', 'zh'))
);

create table public.notes_push_reminders (
  subscription_id uuid not null references public.notes_push_subscriptions(id) on delete cascade,
  reminder_key text not null,
  fire_at timestamptz not null,
  sent_at timestamptz,
  primary key (subscription_id, reminder_key),
  constraint notes_push_reminder_key check (length(reminder_key) between 1 and 160)
);

create index notes_push_reminders_due on public.notes_push_reminders (fire_at) where sent_at is null;

alter table public.notes_push_subscriptions enable row level security;
alter table public.notes_push_reminders enable row level security;
revoke all on public.notes_push_subscriptions, public.notes_push_reminders from public, anon, authenticated;

-- Replaces a browser's reminder set. Returns 'ok', 'forbidden' (the endpoint
-- belongs to another token) or 'invalid'.
-- p_reminders: [{"key": "...", "fireAt": "2026-12-10T05:30:00Z"}, ...] (at most 200)
create function public.notes_push_sync(
  p_endpoint text, p_p256dh text, p_auth text, p_token_hash text, p_lang text, p_reminders jsonb
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  sub_id uuid;
  stored_hash text;
begin
  if jsonb_typeof(p_reminders) <> 'array' or jsonb_array_length(p_reminders) > 200 then
    return 'invalid';
  end if;

  insert into public.notes_push_subscriptions (endpoint, p256dh, auth, token_hash, lang)
  values (p_endpoint, p_p256dh, p_auth, p_token_hash, p_lang)
  on conflict (endpoint) do nothing
  returning id into sub_id;

  if sub_id is null then
    select s.id, s.token_hash into sub_id, stored_hash
    from public.notes_push_subscriptions s where s.endpoint = p_endpoint for update;
    if stored_hash <> p_token_hash then
      return 'forbidden';
    end if;
    update public.notes_push_subscriptions s
    set p256dh = p_p256dh, auth = p_auth, lang = p_lang, failures = 0, updated_at = now()
    where s.id = sub_id;
  end if;

  delete from public.notes_push_reminders r
  where r.subscription_id = sub_id
    and r.reminder_key not in (select item ->> 'key' from jsonb_array_elements(p_reminders) item);

  insert into public.notes_push_reminders (subscription_id, reminder_key, fire_at)
  select distinct on (item ->> 'key') sub_id, item ->> 'key', (item ->> 'fireAt')::timestamptz
  from jsonb_array_elements(p_reminders) item
  order by item ->> 'key'
  on conflict (subscription_id, reminder_key) do update
    set fire_at = excluded.fire_at,
        -- A moved event is a new reminder; an unchanged one keeps its sent mark.
        sent_at = case when public.notes_push_reminders.fire_at = excluded.fire_at
                       then public.notes_push_reminders.sent_at end;

  return 'ok';
end;
$$;

-- Turns reminders off for a browser. Returns false when nothing matched.
create function public.notes_push_unsubscribe(p_endpoint text, p_token_hash text)
returns boolean language sql security definer set search_path = '' as $$
  with gone as (
    delete from public.notes_push_subscriptions s
    where s.endpoint = p_endpoint and s.token_hash = p_token_hash
    returning 1
  )
  select exists (select 1 from gone);
$$;

-- Called every minute by the scheduler. Marks due reminders as sent (at most
-- once, even with overlapping runs) and returns them grouped per browser.
-- Reminders more than p_stale late (scheduler was down) are dropped unsent.
create function public.notes_push_claim_due(p_limit integer default 500, p_stale interval default interval '15 minutes')
returns table (subscription_id uuid, endpoint text, p256dh text, auth text, lang text, reminders jsonb)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  update public.notes_push_reminders r
  set sent_at = now()
  where r.sent_at is null and r.fire_at < now() - p_stale;

  return query
  with due as (
    select r.subscription_id, r.reminder_key
    from public.notes_push_reminders r
    where r.sent_at is null and r.fire_at <= now()
    order by r.fire_at
    limit p_limit
    for update skip locked
  ), marked as (
    update public.notes_push_reminders r
    set sent_at = now()
    from due
    where r.subscription_id = due.subscription_id and r.reminder_key = due.reminder_key
    returning r.subscription_id, r.reminder_key, r.fire_at
  )
  select s.id, s.endpoint, s.p256dh, s.auth, s.lang,
         jsonb_agg(jsonb_build_object('key', m.reminder_key, 'fireAt', m.fire_at) order by m.fire_at)
  from marked m
  join public.notes_push_subscriptions s on s.id = m.subscription_id
  group by s.id, s.endpoint, s.p256dh, s.auth, s.lang;

  -- Housekeeping: sent reminders, and browsers that have not opened the app in 120 days.
  delete from public.notes_push_reminders r where r.sent_at < now() - interval '2 days';
  delete from public.notes_push_subscriptions s where s.updated_at < now() - interval '120 days';
end;
$$;

-- After a send attempt. gone = the push service says the subscription no
-- longer exists (HTTP 404/410): delete it. Otherwise count the failure and
-- give up after 5 in a row.
create function public.notes_push_report(p_subscription_id uuid, p_ok boolean, p_gone boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_gone then
    delete from public.notes_push_subscriptions s where s.id = p_subscription_id;
  elsif p_ok then
    update public.notes_push_subscriptions s set failures = 0 where s.id = p_subscription_id and s.failures <> 0;
  else
    update public.notes_push_subscriptions s set failures = s.failures + 1 where s.id = p_subscription_id;
    delete from public.notes_push_subscriptions s where s.id = p_subscription_id and s.failures >= 5;
  end if;
end;
$$;

revoke all on function public.notes_push_sync(text, text, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.notes_push_unsubscribe(text, text) from public, anon, authenticated;
revoke all on function public.notes_push_claim_due(integer, interval) from public, anon, authenticated;
revoke all on function public.notes_push_report(uuid, boolean, boolean) from public, anon, authenticated;
grant execute on function public.notes_push_sync(text, text, text, text, text, jsonb) to tagworks_ingest;
grant execute on function public.notes_push_unsubscribe(text, text) to tagworks_ingest;
grant execute on function public.notes_push_claim_due(integer, interval) to tagworks_ingest;
grant execute on function public.notes_push_report(uuid, boolean, boolean) to tagworks_ingest;
