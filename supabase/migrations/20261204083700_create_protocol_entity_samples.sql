create table if not exists public.protocol_entity_samples (
 id uuid primary key default gen_random_uuid(),
 provider_id uuid not null references public.data_providers(id),
 subgraph_id text not null,
 deployment_id text not null,
 protocol_name text not null,
 network_name text not null,
 entity_type text not null,
 entity_id text not null,
 entity_payload jsonb not null,
 indexed_block bigint not null,
 observed_at timestamptz not null,
 source_url text not null,
 sample_limit integer not null default 3,
 created_at timestamptz not null default now(),
 constraint protocol_entity_samples_identity_unique unique(subgraph_id,deployment_id,entity_type,entity_id),
 constraint protocol_entity_samples_payload_object check(jsonb_typeof(entity_payload)='object'),
 constraint protocol_entity_samples_sample_limit_positive check(sample_limit>0)
);
create index if not exists idx_protocol_entity_samples_latest
 on public.protocol_entity_samples(protocol_name,network_name,entity_type,observed_at desc);
alter table public.protocol_entity_samples enable row level security;
revoke all on table public.protocol_entity_samples from anon,authenticated;
grant all on table public.protocol_entity_samples to service_role;
create index if not exists idx_protocol_entity_samples_provider_id on public.protocol_entity_samples(provider_id);
