create table if not exists public.etherscan_chain_catalog_snapshots (
  id uuid primary key default gen_random_uuid(),
  chain_id text not null,
  chain_name text not null,
  block_explorer_url text,
  api_url text,
  provider_status smallint,
  provider_comment text,
  raw_payload jsonb not null,
  source_url text not null default 'https://api.etherscan.io/v2/chainlist',
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint etherscan_chain_catalog_chain_observed_key unique (chain_id, observed_at),
  constraint etherscan_chain_catalog_status_check check (provider_status is null or provider_status between 0 and 2)
);
create index if not exists idx_etherscan_chain_catalog_chain_time on public.etherscan_chain_catalog_snapshots (chain_id, observed_at desc);
create index if not exists idx_etherscan_chain_catalog_status_time on public.etherscan_chain_catalog_snapshots (provider_status, observed_at desc);
alter table public.etherscan_chain_catalog_snapshots enable row level security;
revoke all on public.etherscan_chain_catalog_snapshots from public, anon, authenticated;
grant all on public.etherscan_chain_catalog_snapshots to service_role;
comment on table public.etherscan_chain_catalog_snapshots is 'Historical snapshots of the public Etherscan V2 chain registry. This is chain metadata/status only, not on-chain activity or proof of API-plan entitlement.';
create or replace view public.v_etherscan_latest_chain_catalog with (security_invoker = true) as
with latest as (select max(observed_at) as observed_at from public.etherscan_chain_catalog_snapshots),
rows_at_latest as (select s.* from public.etherscan_chain_catalog_snapshots s join latest l on l.observed_at=s.observed_at)
select max(observed_at) as observed_at,
count(*)::integer as listed_chain_count,
count(*) filter (where provider_status=1)::integer as provider_status_ok_count,
count(*) filter (where provider_status=2)::integer as provider_status_degraded_count,
count(*) filter (where provider_status=0)::integer as provider_status_offline_count,
count(*) filter (where provider_status is null)::integer as unknown_status_count,
count(*) filter (where lower(chain_name) like '%testnet%' or lower(chain_name) like '%sepolia%' or lower(chain_name) like '%hoodi%' or lower(chain_name) like '%test%')::integer as test_network_count,
count(*) filter (where block_explorer_url is not null)::integer as chains_with_explorer_count
from rows_at_latest;
revoke all on public.v_etherscan_latest_chain_catalog from public, anon, authenticated;
grant select on public.v_etherscan_latest_chain_catalog to service_role;
comment on view public.v_etherscan_latest_chain_catalog is 'Service-role-only summary of the latest Etherscan V2 chain registry response. Provider status describes registry-reported endpoint status, not independent uptime validation.';
insert into public.data_providers (name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values ('Etherscan API V2','etherscan_v2','EVM chain registry and on-chain explorer data','https://etherscan.io/','https://docs.etherscan.io/','public_no_key_metadata_only',true,true,'Initial integration is limited to the public /v2/chainlist registry endpoint and does not require an API key. Account, transaction, token, contract, logs and gas endpoints require an Etherscan API key; add it as the Supabase Edge Function secret ETHERSCAN_API_KEY before enabling those data pulls. Free plan currently advertises 3 calls/second, up to 100,000 calls/day, selected-chain coverage, community endpoints and attribution. Do not infer plan entitlements from chain registry membership.')
on conflict (slug) do update set name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,is_active=true,attribution_required=true,notes=excluded.notes,updated_at=now();
do $$ declare existing_job_id bigint; begin
select jobid into existing_job_id from cron.job where jobname='nexora-etherscan-chain-catalog-daily';
if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
perform cron.schedule('nexora-etherscan-chain-catalog-daily','57 0 * * *',$job$
select net.http_post(url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-etherscan-chain-catalog',
headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),
body := '{}'::jsonb,timeout_milliseconds := 60000); $job$); end $$;
