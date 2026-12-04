create table if not exists public.blockscout_chain_stats_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id),
  chain_id bigint not null,
  chain_name text not null,
  total_blocks numeric,
  total_transactions numeric,
  total_addresses numeric,
  average_block_time numeric,
  coin_price numeric,
  market_cap numeric,
  raw_payload jsonb not null default '{}'::jsonb,
  observed_at timestamptz not null default now()
);
create index if not exists blockscout_chain_stats_latest_idx
  on public.blockscout_chain_stats_snapshots(chain_id, observed_at desc);
alter table public.blockscout_chain_stats_snapshots enable row level security;
revoke all on public.blockscout_chain_stats_snapshots from anon, authenticated;
grant select, insert on public.blockscout_chain_stats_snapshots to service_role;

create or replace view public.v_blockscout_latest_chain_stats
with (security_invoker = true) as
select distinct on (chain_id)
  chain_id, chain_name, total_blocks, total_transactions, total_addresses,
  average_block_time, coin_price, market_cap, observed_at
from public.blockscout_chain_stats_snapshots
order by chain_id, observed_at desc;
revoke all on public.v_blockscout_latest_chain_stats from anon, authenticated;
grant select on public.v_blockscout_latest_chain_stats to service_role;

update public.data_providers
set is_active = true,
    access_type = 'api_key_required_free_tier_chain_dependent',
    notes = 'Authenticated Blockscout Pro API integration. Server-side only; chain coverage and free-tier entitlements are verified per request. Internal research snapshots; no public display or redistribution enabled pending data-use review.',
    updated_at = now()
where slug = 'blockscout_api';
