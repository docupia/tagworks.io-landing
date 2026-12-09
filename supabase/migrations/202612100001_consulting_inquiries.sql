-- /consulting inquiries (step 7 of the personal brand plan, 2026-12-10).
--
-- Anyone can send one, signed in or not. Five per email address (or signed-in
-- account) per day, like Custom plan inquiries. The super admin reads and
-- updates them on /admin. Consulting cases themselves live in code
-- (apps/web/lib/consulting.ts), not here.

create table public.consulting_inquiries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  company text,
  topic text not null,
  message text not null,
  locale text not null default 'en',
  status text not null default 'new',
  admin_note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint consulting_inquiries_name check (char_length(btrim(name)) between 1 and 100),
  constraint consulting_inquiries_email check (
    char_length(email) between 3 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  constraint consulting_inquiries_company check (company is null or char_length(company) between 1 and 200),
  constraint consulting_inquiries_topic check (topic in ('integration', 'automation', 'ai', 'diagnosis', 'other')),
  constraint consulting_inquiries_message check (char_length(btrim(message)) between 1 and 3000),
  constraint consulting_inquiries_locale check (locale in ('en', 'ko', 'ja', 'es', 'de', 'zh')),
  constraint consulting_inquiries_status check (status in ('new', 'replied', 'call', 'proposal', 'won', 'closed')),
  constraint consulting_inquiries_note check (admin_note is null or char_length(admin_note) <= 2000)
);

create index consulting_inquiries_created_idx on public.consulting_inquiries (created_at desc);
create index consulting_inquiries_email_created_idx on public.consulting_inquiries (lower(email), created_at desc);

alter table public.consulting_inquiries enable row level security;
revoke all on table public.consulting_inquiries from public, anon, authenticated, tagworks_ingest;

create function public.submit_consulting_inquiry(
  target_owner_id uuid,
  contact_name text,
  contact_email text,
  company_name text,
  inquiry_topic text,
  inquiry_message text,
  inquiry_locale text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  recent integer;
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(lower(btrim(contact_email)), 83));
  select count(*)::integer into recent
  from public.consulting_inquiries
  where created_at > timezone('utc', now()) - interval '1 day'
    and (lower(email) = lower(btrim(contact_email))
      or (target_owner_id is not null and owner_id = target_owner_id));
  if recent >= 5 then
    raise exception 'too many inquiries' using errcode = 'P0429';
  end if;

  insert into public.consulting_inquiries (owner_id, name, email, company, topic, message, locale)
  values (target_owner_id, btrim(contact_name), lower(btrim(contact_email)),
          nullif(btrim(coalesce(company_name, '')), ''), inquiry_topic, btrim(inquiry_message), inquiry_locale)
  returning id into new_id;
  return new_id;
end;
$$;

-- Admin: open ones first, newest first.
create function public.admin_list_consulting_inquiries(admin_owner_id uuid, max_rows integer default 100)
returns table (
  id uuid, owner_id uuid, name text, email text, company text, topic text, message text,
  locale text, status text, admin_note text, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.require_super_admin(admin_owner_id);
  return query
  select i.id, i.owner_id, i.name, i.email, i.company, i.topic, i.message, i.locale, i.status, i.admin_note, i.created_at
  from public.consulting_inquiries as i
  order by (i.status in ('won', 'closed')) asc, i.created_at desc
  limit least(greatest(coalesce(max_rows, 100), 1), 500);
end;
$$;

create function public.admin_update_consulting_inquiry(admin_owner_id uuid, inquiry_id uuid, new_status text, note text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.require_super_admin(admin_owner_id);
  update public.consulting_inquiries
  set status = new_status,
      admin_note = nullif(btrim(coalesce(note, '')), ''),
      updated_at = timezone('utc', now())
  where id = inquiry_id;
  if not found then
    raise exception 'no such inquiry' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.submit_consulting_inquiry(uuid, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_list_consulting_inquiries(uuid, integer) from public, anon, authenticated;
revoke all on function public.admin_update_consulting_inquiry(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.submit_consulting_inquiry(uuid, text, text, text, text, text, text) to tagworks_ingest;
grant execute on function public.admin_list_consulting_inquiries(uuid, integer) to tagworks_ingest;
grant execute on function public.admin_update_consulting_inquiry(uuid, uuid, text, text) to tagworks_ingest;
