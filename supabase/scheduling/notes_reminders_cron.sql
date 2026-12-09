-- Runs TagWorks Notes schedule reminders every minute: Supabase pg_cron calls
-- the web app's /api/cron/notes-reminders with the CRON_SECRET.
-- Run once in the SQL editor of the PRODUCTION project, after:
--   * migration 202612090002_notes_push_reminders.sql is applied,
--   * NOTES_VAPID_* and CRON_SECRET are set in Vercel and deployed.
-- Do not commit the real secret: paste it only into the SQL editor.

-- 1. Extensions (also available under Database → Extensions).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 2. Keep the secret in Vault, not in the job text. Use the same value as CRON_SECRET in Vercel.
select vault.create_secret('PASTE_CRON_SECRET_HERE', 'tagworks_cron_secret');

-- 3. Every minute. Use the canonical address (a redirect would drop the POST).
select cron.schedule(
  'tagworks-notes-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://tagworks.io/api/cron/notes-reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'tagworks_cron_secret')
    ),
    timeout_milliseconds := 30000
  );
  $$
);

-- Check it runs (status_code should be 200):
--   select start_time, status, return_message from cron.job_run_details order by start_time desc limit 5;
--   select created, status_code, content from net._http_response order by created desc limit 5;
-- Change the secret: select vault.update_secret((select id from vault.secrets where name = 'tagworks_cron_secret'), 'NEW_SECRET');
-- Stop:             select cron.unschedule('tagworks-notes-reminders');
