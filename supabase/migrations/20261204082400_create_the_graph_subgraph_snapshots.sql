create table if not exists public.the_graph_subgraph_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id),
  subgraph_name text not null,
  subgraph_id text not null,
  deployment_id text,
  indexed_block bigint,
  has_indexing_errors boolean not null default false,
  payload jsonb not null,
  source_url text not null,
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint the_graph_subgraph_snapshots_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint the_graph_subgraph_snapshots_identity_unique unique (subgraph_id, deployment_id, indexed_block)
);
create index if not exists idx_the_graph_subgraph_snapshots_latest
  on public.the_graph_subgraph_snapshots (subgraph_id, observed_at desc);
alter table public.the_graph_subgraph_snapshots enable row level security;
revoke all on table public.the_graph_subgraph_snapshots from anon, authenticated;
grant all on table public.the_graph_subgraph_snapshots to service_role;
comment on table public.the_graph_subgraph_snapshots is 'Internal-only raw protocol snapshots from validated The Graph Foundation Gateway subgraphs. No public redistribution enabled.';

create index if not exists idx_the_graph_subgraph_snapshots_provider_id on public.the_graph_subgraph_snapshots(provider_id);
