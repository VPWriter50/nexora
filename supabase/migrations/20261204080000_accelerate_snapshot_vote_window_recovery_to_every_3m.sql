-- Accelerate bounded Snapshot vote recovery while preserving one-request-per-second API pacing.
DO $$
DECLARE
  existing_job_id bigint;
BEGIN
  SELECT jobid INTO existing_job_id
  FROM cron.job
  WHERE jobname IN (
    'nexora-snapshot-vote-time-windows-hourly',
    'nexora-snapshot-vote-time-windows-every-3m'
  )
  ORDER BY CASE WHEN jobname = 'nexora-snapshot-vote-time-windows-hourly' THEN 0 ELSE 1 END
  LIMIT 1;

  IF existing_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(existing_job_id);
  END IF;

  PERFORM cron.schedule(
    'nexora-snapshot-vote-time-windows-every-3m',
    '*/3 * * * *',
    $command$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-snapshot-governance-vote-windows',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),
          'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 150000
      );
    $command$
  );
END $$;

DO $$
BEGIN
  IF (SELECT count(*) FROM cron.job WHERE jobname = 'nexora-snapshot-vote-time-windows-every-3m' AND active AND schedule = '*/3 * * * *') <> 1 THEN
    RAISE EXCEPTION 'Snapshot vote recovery schedule verification failed';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nexora-snapshot-vote-time-windows-hourly' AND active) THEN
    RAISE EXCEPTION 'Legacy Snapshot vote recovery schedule is still active';
  END IF;
END $$;
