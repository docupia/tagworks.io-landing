-- Read-only security audit for a Supabase project (dev or production).
-- Paste into the SQL editor and run each query. Every query should return
-- zero rows; any row is something to fix before launch.

-- 1. Tables in exposed schemas without RLS.
select n.nspname as schema, c.relname as table_name
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p')
  and n.nspname in ('public', 'hosting', 'notes', 'blog')
  and not c.relrowsecurity
order by 1, 2;

-- 2. Views readable by anon/authenticated that do not run as the caller
--    (these bypass RLS on the tables they read).
select n.nspname as schema, c.relname as view_name,
       has_table_privilege('anon', c.oid, 'select') as anon_can_select,
       has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('v', 'm')
  and n.nspname in ('public', 'hosting', 'notes', 'blog')
  and coalesce((select option_value from pg_options_to_table(c.reloptions)
                where option_name = 'security_invoker'), 'false') <> 'true'
  and (has_table_privilege('anon', c.oid, 'select')
       or has_table_privilege('authenticated', c.oid, 'select'))
order by 1, 2;

-- 3. SECURITY DEFINER functions that anon can execute. Expected: only the
--    intentionally public RPCs (get_published_page, get_page_availability,
--    public_username_owns_page). Anything else needs a review.
select n.nspname as schema, p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.prosecdef
  and n.nspname in ('public', 'hosting', 'notes', 'blog')
  and has_function_privilege('anon', p.oid, 'execute')
  and p.proname not in ('get_published_page', 'get_page_availability', 'public_username_owns_page')
order by 1, 2;

-- 4. SECURITY DEFINER functions without a fixed search_path.
select n.nspname as schema, p.proname as function_name
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.prosecdef
  and n.nspname in ('public', 'hosting', 'notes', 'blog')
  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')
order by 1, 2;

-- 5. Tables with RLS on and a grant to anon/authenticated but no policy
--    for that role (usually harmless, but confirms intent).
select n.nspname as schema, c.relname as table_name
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and c.relrowsecurity
  and n.nspname in ('public', 'hosting', 'notes', 'blog')
  and (has_table_privilege('anon', c.oid, 'select,insert,update,delete')
       or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete'))
  and not exists (select 1 from pg_policies pol
                  where pol.schemaname = n.nspname and pol.tablename = c.relname)
order by 1, 2;

-- 6. Public storage buckets (published pages should be served from the
--    publisher domain, not straight from a public bucket).
select id, public, allowed_mime_types from storage.buckets order by id;
