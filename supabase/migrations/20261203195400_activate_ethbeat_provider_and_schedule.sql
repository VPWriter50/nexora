update public.data_providers
set name='ETHBEAT (formerly L2BEAT)',
    provider_type='Layer 2 risk, TVS and ecosystem intelligence',
    website_url='https://ethbeat.org/',
    api_documentation_url='https://api.ethbeat.org/docs/',
    access_type='public_no_key_rate_limited',
    is_active=true,
    attribution_required=true,
    notes='Live integration: sync-ethbeat-layer2-projects. Official API has rate limits; scheduled once daily. Attribute provider as ETHBEAT (formerly L2BEAT). Captures project directory, provider-assessed stage/risks, and reported TVS snapshots. TVS and risk assessments are provider claims, not NEXORA independent verification. API documentation: https://api.ethbeat.org/docs/.'
where slug='l2beat';

do $$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id from cron.job where jobname='nexora-ethbeat-layer2-projects-daily';
  if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
  perform cron.schedule(
    'nexora-ethbeat-layer2-projects-daily',
    '55 0 * * *',
    $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-ethbeat-layer2-projects',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),
          'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000
      );
    $job$
  );
end $$;