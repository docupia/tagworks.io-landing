-- E-mail subscription for new posts and works (step 8 of the personal brand plan).
--
-- Double opt-in: subscribing stores the address as 'pending' with the SHA-256
-- of a one-time confirmation token (valid 7 days). Only the link in that
-- e-mail confirms it. Every subscriber has a random unsubscribe token, kept so
-- each sent e-mail can carry a working one-click unsubscribe link (it can
-- only unsubscribe, so it is stored as is). Sending is manual for now: the
-- super admin exports confirmed addresses from /admin.

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  locale text not null default 'en',
  status text not null default 'pending',
  source text,
  confirm_token_hash text,
  confirm_sent_at timestamptz,
  confirm_sends integer not null default 0,
  unsubscribe_token text not null,
  created_at timestamptz not null default timezone('utc', now()),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  constraint newsletter_email check (
    char_length(email) between 3 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and email = lower(email)
  ),
  constraint newsletter_locale check (locale in ('en', 'ko', 'ja', 'es', 'de', 'zh')),
  constraint newsletter_status check (status in ('pending', 'confirmed', 'unsubscribed')),
  constraint newsletter_source check (source is null or char_length(source) <= 40),
  constraint newsletter_confirm_hash check (confirm_token_hash is null or confirm_token_hash ~ '^[0-9a-f]{64}$'),
  constraint newsletter_unsubscribe_token check (unsubscribe_token ~ '^[A-Za-z0-9_-]{32,64}$')
);

create unique index newsletter_subscribers_email on public.newsletter_subscribers (email);
create unique index newsletter_subscribers_confirm on public.newsletter_subscribers (confirm_token_hash) where confirm_token_hash is not null;
create unique index newsletter_subscribers_unsubscribe on public.newsletter_subscribers (unsubscribe_token);

alter table public.newsletter_subscribers enable row level security;
revoke all on table public.newsletter_subscribers from public, anon, authenticated, tagworks_ingest;

-- Start (or restart) a subscription. Returns:
--   'send'      a confirmation e-mail should go out (new, still pending, or re-subscribing)
--   'confirmed' already subscribed; nothing is sent
-- At most 3 confirmation e-mails per address per day (errcode P0429).
-- unsubscribe_token is kept from the first row; the caller's is used for new rows.
create function public.newsletter_subscribe(
  subscriber_email text,
  subscriber_locale text,
  token_hash text,
  new_unsubscribe_token text,
  subscribe_source text
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  normalized text := lower(btrim(subscriber_email));
  row public.newsletter_subscribers%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(normalized, 84));
  select * into row from public.newsletter_subscribers where email = normalized for update;

  if found and row.status = 'confirmed' then
    return 'confirmed';
  end if;

  if found then
    if row.confirm_sent_at > timezone('utc', now()) - interval '1 day' and row.confirm_sends >= 3 then
      raise exception 'too many confirmation e-mails' using errcode = 'P0429';
    end if;
    update public.newsletter_subscribers
    set status = 'pending',
        locale = subscriber_locale,
        source = coalesce(subscribe_source, source),
        confirm_token_hash = token_hash,
        confirm_sends = case when confirm_sent_at > timezone('utc', now()) - interval '1 day' then confirm_sends + 1 else 1 end,
        confirm_sent_at = timezone('utc', now()),
        unsubscribed_at = null
    where id = row.id;
  else
    insert into public.newsletter_subscribers
      (email, locale, source, confirm_token_hash, confirm_sent_at, confirm_sends, unsubscribe_token)
    values (normalized, subscriber_locale, subscribe_source, token_hash, timezone('utc', now()), 1, new_unsubscribe_token);
  end if;
  return 'send';
end;
$$;

-- Confirm from the e-mail link. Returns the address, or null when the token
-- is unknown, used or older than 7 days.
create function public.newsletter_confirm(token_hash text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  confirmed_email text;
begin
  update public.newsletter_subscribers
  set status = 'confirmed', confirmed_at = timezone('utc', now()), confirm_token_hash = null, confirm_sends = 0
  where confirm_token_hash = token_hash
    and status = 'pending'
    and confirm_sent_at > timezone('utc', now()) - interval '7 days'
  returning email into confirmed_email;
  return confirmed_email;
end;
$$;

-- Unsubscribe from any e-mail's link. Returns the address (also when already
-- unsubscribed, so the page can say so), or null for an unknown token.
create function public.newsletter_unsubscribe(token text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  subscriber_email text;
begin
  update public.newsletter_subscribers
  set status = 'unsubscribed',
      unsubscribed_at = coalesce(unsubscribed_at, timezone('utc', now())),
      confirm_token_hash = null
  where unsubscribe_token = token
  returning email into subscriber_email;
  return subscriber_email;
end;
$$;

-- Admin: counts for /admin.
create function public.admin_newsletter_summary(admin_owner_id uuid)
returns table (confirmed integer, pending integer, unsubscribed integer, confirmed_last_30_days integer)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.require_super_admin(admin_owner_id);
  return query
  select
    count(*) filter (where s.status = 'confirmed')::integer,
    count(*) filter (where s.status = 'pending')::integer,
    count(*) filter (where s.status = 'unsubscribed')::integer,
    count(*) filter (where s.status = 'confirmed' and s.confirmed_at > timezone('utc', now()) - interval '30 days')::integer
  from public.newsletter_subscribers as s;
end;
$$;

-- Admin: confirmed subscribers for sending, with their unsubscribe tokens.
create function public.admin_export_newsletter(admin_owner_id uuid)
returns table (email text, locale text, confirmed_at timestamptz, unsubscribe_token text)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.require_super_admin(admin_owner_id);
  return query
  select s.email, s.locale, s.confirmed_at, s.unsubscribe_token
  from public.newsletter_subscribers as s
  where s.status = 'confirmed'
  order by s.confirmed_at, s.email;
end;
$$;

revoke all on function public.newsletter_subscribe(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.newsletter_confirm(text) from public, anon, authenticated;
revoke all on function public.newsletter_unsubscribe(text) from public, anon, authenticated;
revoke all on function public.admin_newsletter_summary(uuid) from public, anon, authenticated;
revoke all on function public.admin_export_newsletter(uuid) from public, anon, authenticated;
grant execute on function public.newsletter_subscribe(text, text, text, text, text) to tagworks_ingest;
grant execute on function public.newsletter_confirm(text) to tagworks_ingest;
grant execute on function public.newsletter_unsubscribe(text) to tagworks_ingest;
grant execute on function public.admin_newsletter_summary(uuid) to tagworks_ingest;
grant execute on function public.admin_export_newsletter(uuid) to tagworks_ingest;
