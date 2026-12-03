create table if not exists public.solana_network_metric_snapshots (
  id uuid primary key default gen_random_uuid(),
  cluster text not null default 'mainnet-beta',
  rpc_endpoint text not null default 'https://api.mainnet.solana.com',
  node_health text,
  block_height bigint,
  absolute_slot bigint,
  epoch bigint,
  slot_index bigint,
  slots_in_epoch bigint,
  transaction_count bigint,
  node_version text,
  performance_samples jsonb not null default '[]'::jsonb,
  performance_window_seconds integer,
  transactions_per_second numeric,
  raw_epoch_info jsonb not null default '{}'::jsonb,
  raw_payload jsonb not null,
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_solana_network_metrics_cluster_time on public.solana_network_metric_snapshots (cluster, observed_at desc);
alter table public.solana_network_metric_snapshots enable row level security;
revoke all on public.solana_network_metric_snapshots from public, anon, authenticated;
grant all on public.solana_network_metric_snapshots to service_role;
comment on table public.solana_network_metric_snapshots is 'Historical Solana mainnet network telemetry from the shared public JSON-RPC endpoint. Public RPC is rate-limited and has no SLA; research telemetry only, not production infrastructure monitoring.';
create or replace view public.v_solana_latest_network_metrics with (security_invoker = true) as
select distinct on (cluster) cluster,rpc_endpoint,node_health,block_height,absolute_slot,epoch,slot_index,slots_in_epoch,transaction_count,node_version,performance_window_seconds,transactions_per_second,observed_at
from public.solana_network_metric_snapshots order by cluster,observed_at desc;
revoke all on public.v_solana_latest_network_metrics from public,anon,authenticated;
grant select on public.v_solana_latest_network_metrics to service_role;
comment on view public.v_solana_latest_network_metrics is 'Service-role-only latest Solana cluster telemetry. Public RPC response is one provider observation, not a guaranteed uptime or consensus measurement.';
insert into public.data_providers (name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values ('Solana JSON-RPC','solana_json_rpc','Solana network and blockchain RPC telemetry','https://solana.com/','https://solana.com/docs/rpc','public_no_key_rate_limited',true,false,'Initial integration uses the public mainnet-beta JSON-RPC endpoint for low-frequency network telemetry only. Public RPC is shared, rate-limited and has no SLA; not suitable as production infrastructure. Do not use for bulk indexing or high-volume product traffic. Official docs recommend a dedicated RPC provider for production.')
on conflict (slug) do update set name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,is_active=true,attribution_required=excluded.attribution_required,notes=excluded.notes,updated_at=now();
do $$ declare existing_job_id bigint; begin
select jobid into existing_job_id from cron.job where jobname='nexora-solana-network-metrics-daily';
if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
perform cron.schedule('nexora-solana-network-metrics-daily','58 0 * * *',$job$
select net.http_post(url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-solana-network-metrics',
headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),
body := '{}'::jsonb,timeout_milliseconds := 60000); $job$); end $$;
