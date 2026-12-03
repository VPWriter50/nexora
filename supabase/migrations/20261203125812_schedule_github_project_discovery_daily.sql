select cron.schedule(
  'nexora-github-discovery-daily',
  '30 0 * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'nexora_project_url') || '/functions/v1/discover-github-projects',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'nexora_scheduler_auth'),
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'nexora_scheduler_auth')
      ),
      body := '{}'::jsonb
    );
  $job$
);
