do $$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname='nexora-blockscout-chain-stats-every-6h';
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
end $$;

select cron.schedule(
  'nexora-blockscout-chain-stats-every-6h',
  '12 */6 * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-blockscout-chain-stats',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),
        'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 90000
    );
  $job$
);

update public.data_providers
set notes = 'Authenticated Blockscout Pro API integration using server-side Bearer authentication. Automated six-hour snapshots currently cover Ethereum (1), OP Mainnet (10), Gnosis (100), and Arbitrum One (42161), the chains confirmed accessible on the current key tier. BNB Smart Chain (56) and Avalanche (43114) returned 404; Polygon (137) and Base (8453) returned 402 and are excluded pending plan/chain entitlement review. Internal research snapshots only; no public display or redistribution enabled.',
    updated_at = now()
where slug='blockscout_api';
