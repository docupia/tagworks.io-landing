-- Per-app plans ("entitlements") for TagWorks apps other than Hosting.
--
-- Hosting's plan stays where it is, in public.billing_accounts (its PayPal
-- ledger and the rules in get_account_plan). apps/web/lib/entitlements.ts
-- reads both and returns one list per user, so there is a single answer to
-- "what can this account use" without a second copy of the hosting plan.
-- No row here means the app's free plan.

create table public.entitlements (
  owner_id uuid not null references auth.users(id) on delete cascade,
  app text not null,
  plan text not null default 'free',
  status text not null default 'active',
  source text not null default 'manual',
  period_end timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, app),
  -- Hosting is deliberately absent: its plan lives in billing_accounts.
  constraint entitlements_app check (app in ('notes')),
  constraint entitlements_plan check (plan ~ '^[a-z][a-z0-9_-]{1,30}$'),
  constraint entitlements_status check (status in ('active', 'cancelled', 'expired')),
  constraint entitlements_source check (source in ('manual', 'promo', 'paypal')),
  constraint entitlements_note check (note is null or length(note) <= 500)
);

alter table public.entitlements enable row level security;
revoke all on public.entitlements from public, anon, authenticated;

create trigger entitlements_updated_at
before update on public.entitlements
for each row execute function public.set_updated_at();

-- The server (tagworks_ingest) reads a user's rows through this function.
create function public.get_app_entitlements(target_owner_id uuid)
returns table (app text, plan text, status text, source text, period_end timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.app, e.plan, e.status, e.source, e.period_end
  from public.entitlements e
  where e.owner_id = target_owner_id
  order by e.app;
$$;

revoke all on function public.get_app_entitlements(uuid) from public, anon, authenticated;
grant execute on function public.get_app_entitlements(uuid) to tagworks_ingest;
