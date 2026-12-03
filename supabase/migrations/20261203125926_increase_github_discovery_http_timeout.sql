select cron.alter_job(
  (select jobid from cron.job where jobname = 'nexora-github-discovery-daily'),
  command := $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'nexora_project_url') || '/functions/v1/discover-github-projects',
      body := '{}'::jsonb,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'nexora_scheduler_auth'),
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'nexora_scheduler_auth')
      ),
      timeout_milliseconds := 60000
    );
  $job$
);
