select cron.unschedule(24);
select cron.schedule(
  'nexora-cosmos-chain-registry-every-5m',
  '*/5 * * * *',
  $job$select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-cosmos-chain-registry',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),
    body := '{}'::jsonb, timeout_milliseconds := 90000
  );$job$
);