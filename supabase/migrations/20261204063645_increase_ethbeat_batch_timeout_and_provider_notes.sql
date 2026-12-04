do $$
declare v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname='nexora-ethbeat-project-details-daily';
  if v_job_id is not null then
    perform cron.alter_job(
      v_job_id,
      command := $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-ethbeat-project-details',
          headers := jsonb_build_object(
            'Content-Type','application/json',
            'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),
            'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')
          ),
          body := '{}'::jsonb,
          timeout_milliseconds := 120000
        );
      $job$
    );
  end if;
  update public.data_providers
  set notes='Public CROPS static catalogue (no API key or rate limit) plus rate-controlled per-project contracts/tokens endpoints. CROPS ratings are ETHBEAT assessments, not audits or certification. Contract/token enrichment uses a 40-task batch every 20 minutes with one request per second, automatic queueing for new projects, stale-task recovery and 30-day refresh. Scheduler timeout is 120 seconds. Attribution and provider caveats apply.',
      updated_at=now()
  where slug='l2beat';
end $$;