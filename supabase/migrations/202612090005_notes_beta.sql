-- TagWorks Notes beta testers (step 6 of the personal brand plan).
--
-- Signed-in users apply once (they can edit while the application is open);
-- the super admin selects 15–20 of them on /admin. Selecting a tester records
-- a Notes entitlement with plan 'beta-tester', so the promised benefit ("one
-- year free once Notes has paid features") can be applied later from data.

create table public.notes_beta_applications (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  devices text[] not null default '{}',
  use_case text not null,
  locale text not null default 'en',
  status text not null default 'applied',
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz,
  constraint notes_beta_devices check (devices <@ array['iphone', 'android', 'mac', 'windows', 'other']::text[] and cardinality(devices) between 1 and 5),
  constraint notes_beta_use_case check (length(btrim(use_case)) between 1 and 1000),
  constraint notes_beta_locale check (locale in ('en', 'ja', 'es', 'de', 'zh', 'ko')),
  constraint notes_beta_status check (status in ('applied', 'selected', 'declined', 'withdrawn')),
  constraint notes_beta_note check (admin_note is null or length(admin_note) <= 2000)
);

create index notes_beta_applications_status on public.notes_beta_applications (status, created_at);

alter table public.notes_beta_applications enable row level security;
revoke all on public.notes_beta_applications from public, anon, authenticated;

create trigger notes_beta_applications_updated_at
before update on public.notes_beta_applications
for each row execute function public.set_updated_at();

-- Apply, or update an open application. A decided one ('selected', 'declined')
-- is not changed: returns its status. A withdrawn application can be sent again.
create function public.notes_beta_apply(target_owner_id uuid, chosen_devices text[], description text, application_locale text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  current_status text;
begin
  select a.status into current_status from public.notes_beta_applications a where a.owner_id = target_owner_id for update;
  if current_status in ('selected', 'declined') then
    return current_status;
  end if;
  insert into public.notes_beta_applications as a (owner_id, devices, use_case, locale, status)
  values (target_owner_id, (select array_agg(distinct d order by d) from unnest(chosen_devices) d), btrim(description), application_locale, 'applied')
  on conflict (owner_id) do update set
    devices = excluded.devices, use_case = excluded.use_case, locale = excluded.locale, status = 'applied', decided_at = null;
  return 'applied';
end;
$$;

-- The applicant takes back an open application.
create function public.notes_beta_withdraw(target_owner_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  update public.notes_beta_applications set status = 'withdrawn'
  where owner_id = target_owner_id and status = 'applied'
  returning true;
$$;

create function public.notes_beta_get(target_owner_id uuid)
returns table (devices text[], use_case text, status text, created_at timestamptz, decided_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.devices, a.use_case, a.status, a.created_at, a.decided_at
  from public.notes_beta_applications a where a.owner_id = target_owner_id;
$$;

-- Admin: every application with the account e-mail, open ones first.
create function public.admin_list_notes_beta(admin_owner_id uuid, max_rows integer default 200)
returns table (
  owner_id uuid, email text, devices text[], use_case text, locale text, status text,
  admin_note text, created_at timestamptz, decided_at timestamptz
)
language plpgsql stable security definer set search_path = pg_catalog, public as $$
begin
  perform public.require_super_admin(admin_owner_id);
  return query
  select a.owner_id, u.email::text, a.devices, a.use_case, a.locale, a.status, a.admin_note, a.created_at, a.decided_at
  from public.notes_beta_applications a
  join auth.users u on u.id = a.owner_id
  order by (a.status = 'applied') desc, (a.status = 'selected') desc, a.created_at
  limit least(greatest(coalesce(max_rows, 200), 1), 1000);
end;
$$;

-- Admin: decide. 'selected' records the Notes 'beta-tester' entitlement;
-- moving away from 'selected' removes it (never touches a paid Notes plan).
create function public.admin_decide_notes_beta(admin_owner_id uuid, target_owner_id uuid, new_status text, note text)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  perform public.require_super_admin(admin_owner_id);
  if new_status not in ('applied', 'selected', 'declined') then
    raise exception 'invalid beta status' using errcode = '22023';
  end if;
  update public.notes_beta_applications
  set status = new_status,
      admin_note = nullif(btrim(coalesce(note, '')), ''),
      decided_at = case when new_status = 'applied' then null else timezone('utc', now()) end
  where owner_id = target_owner_id;
  if not found then
    raise exception 'no such application' using errcode = 'P0002';
  end if;

  if new_status = 'selected' then
    insert into public.entitlements as e (owner_id, app, plan, status, source, note)
    values (target_owner_id, 'notes', 'beta-tester', 'active', 'promo',
            'Notes beta tester: one year free once Notes has paid features.')
    on conflict (owner_id, app) do update
      set plan = excluded.plan, status = excluded.status, source = excluded.source, note = excluded.note, period_end = null
      where e.plan in ('free', 'beta-tester');
  else
    delete from public.entitlements where owner_id = target_owner_id and app = 'notes' and plan = 'beta-tester';
  end if;
end;
$$;

revoke all on function public.notes_beta_apply(uuid, text[], text, text) from public, anon, authenticated;
revoke all on function public.notes_beta_withdraw(uuid) from public, anon, authenticated;
revoke all on function public.notes_beta_get(uuid) from public, anon, authenticated;
revoke all on function public.admin_list_notes_beta(uuid, integer) from public, anon, authenticated;
revoke all on function public.admin_decide_notes_beta(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.notes_beta_apply(uuid, text[], text, text) to tagworks_ingest;
grant execute on function public.notes_beta_withdraw(uuid) to tagworks_ingest;
grant execute on function public.notes_beta_get(uuid) to tagworks_ingest;
grant execute on function public.admin_list_notes_beta(uuid, integer) to tagworks_ingest;
grant execute on function public.admin_decide_notes_beta(uuid, uuid, text, text) to tagworks_ingest;
