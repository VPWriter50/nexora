create table if not exists public.protocol_metric_snapshots (
 id uuid primary key default gen_random_uuid(), provider_id uuid not null references public.data_providers(id),
 subgraph_id text not null, deployment_id text not null, protocol_name text not null, network_name text not null,
 metric_name text not null, metric_value numeric not null, metric_unit text not null,
 metric_date date not null default date '0001-01-01', indexed_block bigint not null,
 observed_at timestamptz not null, source_url text not null, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 constraint protocol_metric_snapshots_identity_unique unique (subgraph_id,deployment_id,indexed_block,metric_name,metric_date),
 constraint protocol_metric_snapshots_metadata_object check (jsonb_typeof(metadata)='object')
);
create index if not exists idx_protocol_metric_snapshots_latest on public.protocol_metric_snapshots(protocol_name,network_name,metric_name,observed_at desc);
create index if not exists idx_protocol_metric_snapshots_by_date on public.protocol_metric_snapshots(protocol_name,network_name,metric_name,metric_date desc,observed_at desc);
alter table public.protocol_metric_snapshots enable row level security;
revoke all on table public.protocol_metric_snapshots from anon,authenticated;
grant all on table public.protocol_metric_snapshots to service_role;
create or replace view public.v_protocol_metric_snapshots_latest with (security_invoker=true) as
select distinct on(protocol_name,network_name,metric_name,metric_date)
 protocol_name,network_name,metric_name,metric_value,metric_unit,indexed_block,observed_at,source_url,metadata,
 nullif(metric_date,date '0001-01-01') as metric_date
from public.protocol_metric_snapshots
order by protocol_name,network_name,metric_name,metric_date,observed_at desc,indexed_block desc;
revoke all on public.v_protocol_metric_snapshots_latest from anon,authenticated;
grant select on public.v_protocol_metric_snapshots_latest to service_role;
create index if not exists idx_protocol_metric_snapshots_provider_id on public.protocol_metric_snapshots(provider_id);
