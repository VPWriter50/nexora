create table if not exists public.geckoterminal_pool_snapshots (
  id uuid primary key default gen_random_uuid(),
  endpoint_type text not null check (endpoint_type in ('trending','new')),
  pool_id text not null, network_id text, pool_address text, pool_name text,
  dex_id text, dex_name text, base_token_id text, base_token_address text,
  base_token_name text, base_token_symbol text, quote_token_id text,
  quote_token_address text, quote_token_name text, quote_token_symbol text,
  base_token_price_usd numeric, quote_token_price_usd numeric, reserve_in_usd numeric,
  volume_24h_usd numeric, price_change_24h_percent numeric, tx_buys_24h bigint,
  tx_sells_24h bigint, fdv_usd numeric, market_cap_usd numeric, pool_created_at timestamptz,
  included_payload jsonb not null default '{}'::jsonb, raw_payload jsonb not null,
  source_url text not null, observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint geckoterminal_pool_snapshot_unique unique (endpoint_type,pool_id,observed_at)
);
create index if not exists idx_geckoterminal_pool_network_time on public.geckoterminal_pool_snapshots (network_id,observed_at desc);
create index if not exists idx_geckoterminal_pool_address_time on public.geckoterminal_pool_snapshots (pool_address,observed_at desc);
create index if not exists idx_geckoterminal_pool_type_time on public.geckoterminal_pool_snapshots (endpoint_type,observed_at desc);
alter table public.geckoterminal_pool_snapshots enable row level security;
revoke all on public.geckoterminal_pool_snapshots from public,anon,authenticated;
grant all on public.geckoterminal_pool_snapshots to service_role;
comment on table public.geckoterminal_pool_snapshots is 'Historical GeckoTerminal public API V2 pool discovery snapshots. Public API is beta and rate-limited; trending/new status is a discovery signal, not an endorsement or security assessment.';
create or replace view public.v_geckoterminal_latest_pool_discovery with (security_invoker = true) as
with latest as (select max(observed_at) observed_at from public.geckoterminal_pool_snapshots)
select s.endpoint_type,s.pool_id,s.network_id,s.pool_address,s.pool_name,s.dex_name,s.base_token_name,s.base_token_symbol,s.base_token_address,s.quote_token_name,s.quote_token_symbol,s.quote_token_address,s.base_token_price_usd,s.reserve_in_usd,s.volume_24h_usd,s.price_change_24h_percent,s.tx_buys_24h,s.tx_sells_24h,s.fdv_usd,s.market_cap_usd,s.pool_created_at,s.source_url,s.observed_at
from public.geckoterminal_pool_snapshots s join latest l on s.observed_at=l.observed_at;
revoke all on public.v_geckoterminal_latest_pool_discovery from public,anon,authenticated;
grant select on public.v_geckoterminal_latest_pool_discovery to service_role;
comment on view public.v_geckoterminal_latest_pool_discovery is 'Service-role-only latest GeckoTerminal trending and new pool discovery records. Ranking and market fields are provider-reported and may be incomplete or noisy.';
insert into public.data_providers (name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values ('GeckoTerminal','geckoterminal','DEX pools, on-chain token markets and pool discovery','https://www.geckoterminal.com/','https://api.geckoterminal.com/docs/','public_no_key_rate_limited_beta',true,false,'Initial integration calls global trending pools and global new pools once per daily run, two requests total. Public API is beta, cached and rate-limited; official docs state approximately 10 calls/minute, while CoinGecko help has also stated 30/minute, so NEXORA uses a conservative two calls per day. Trending/new rankings are discovery signals only, not endorsements or security verification.')
on conflict (slug) do update set name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,is_active=true,attribution_required=excluded.attribution_required,notes=excluded.notes,updated_at=now();
do $$ declare existing_job_id bigint; begin
select jobid into existing_job_id from cron.job where jobname='nexora-geckoterminal-pool-discovery-daily';
if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
perform cron.schedule('nexora-geckoterminal-pool-discovery-daily','59 0 * * *',$job$
select net.http_post(url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-geckoterminal-pools',
headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),
body := '{}'::jsonb,timeout_milliseconds := 60000); $job$); end $$;
