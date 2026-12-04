create table if not exists public.cosmos_network_metric_snapshots (
 id uuid primary key default gen_random_uuid(),
 provider_id uuid not null references public.data_providers(id),
 chain_id text not null,
 network_name text not null,
 node_moniker text,
 node_version text,
 latest_block_height bigint,
 latest_block_time timestamptz,
 catching_up boolean,
 peer_count integer,
 node_health text not null,
 observed_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 constraint cosmos_network_metric_snapshots_height_check check(latest_block_height is null or latest_block_height >= 0),
 constraint cosmos_network_metric_snapshots_peer_check check(peer_count is null or peer_count >= 0)
);
create index if not exists cosmos_network_metric_snapshots_latest_idx on public.cosmos_network_metric_snapshots(chain_id,observed_at desc);
alter table public.cosmos_network_metric_snapshots enable row level security;
revoke all on public.cosmos_network_metric_snapshots from anon,authenticated;
grant all on public.cosmos_network_metric_snapshots to service_role;
insert into public.data_providers(name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values('Cosmos Directory public RPC','cosmos_directory_rpc','cometbft_rpc_network_telemetry','https://cosmos.directory/','https://github.com/cometbft/cometbft/blob/main/rpc/openapi/openapi.yaml','public_shared_node_internal_only',true,true,
 'Internal-only low-frequency Cosmos Hub telemetry using a public node selected through Cosmos Directory. The endpoint is a shared third-party public node, not an official Cosmos Hub-operated endpoint; no SLA or numeric rate limit is assumed. One hourly status and peer-count check only. No public display or redistribution until endpoint and underlying data terms are reviewed.')
on conflict(slug) do update set name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,is_active=true,attribution_required=true,notes=excluded.notes,updated_at=now();
create or replace view public.v_cosmos_latest_network_metrics with (security_invoker=true) as
select distinct on(chain_id) chain_id,network_name,node_moniker,node_version,latest_block_height,latest_block_time,catching_up,peer_count,node_health,observed_at
from public.cosmos_network_metric_snapshots order by chain_id,observed_at desc,id desc;
revoke all on public.v_cosmos_latest_network_metrics from anon,authenticated;
grant select on public.v_cosmos_latest_network_metrics to service_role;
