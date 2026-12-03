create table if not exists public.layer2_project_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_project_id text not null,
  project_slug text not null,
  project_name text not null,
  short_name text,
  chain_id text,
  layer text,
  project_type text,
  is_archived boolean,
  host_chain text,
  stacks jsonb not null default '[]'::jsonb,
  ecosystem text,
  gas_tokens jsonb not null default '[]'::jsonb,
  stage text,
  purposes jsonb not null default '[]'::jsonb,
  badges jsonb not null default '[]'::jsonb,
  is_under_review boolean,
  risks jsonb not null default '[]'::jsonb,
  tvs_total_usd numeric,
  tvs_breakdown jsonb not null default '{}'::jsonb,
  tvs_change_7d numeric,
  associated_tokens jsonb not null default '[]'::jsonb,
  source_updated_at timestamptz,
  source_url text not null default 'https://api.ethbeat.org/v1/projects',
  raw_payload jsonb not null,
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint layer2_project_snapshots_slug_observed_key unique (project_slug, observed_at)
);
create index if not exists idx_layer2_project_snapshots_slug_time on public.layer2_project_snapshots (project_slug, observed_at desc);
create index if not exists idx_layer2_project_snapshots_layer_time on public.layer2_project_snapshots (layer, observed_at desc);
create index if not exists idx_layer2_project_snapshots_stage_time on public.layer2_project_snapshots (stage, observed_at desc);
alter table public.layer2_project_snapshots enable row level security;
revoke all on public.layer2_project_snapshots from public, anon, authenticated;
grant all on public.layer2_project_snapshots to service_role;
comment on table public.layer2_project_snapshots is 'Historical ETHBEAT (formerly L2BEAT) rollup project snapshots. Provider-reported assessments and TVS are stored as source data, not NEXORA endorsements or independent audits.';
comment on column public.layer2_project_snapshots.tvs_total_usd is 'Provider-reported Total Value Secured in USD; do not equate with protocol TVL or independently verified assets.';

create or replace view public.v_ethbeat_latest_layer2_summary
with (security_invoker = true)
as
with latest as (select max(observed_at) as observed_at from public.layer2_project_snapshots),
rows_at_latest as (
  select s.* from public.layer2_project_snapshots s join latest l on l.observed_at=s.observed_at
)
select
  max(observed_at) as observed_at,
  count(*)::integer as tracked_project_count,
  count(*) filter (where is_archived is not true)::integer as active_project_count,
  count(*) filter (where layer='layer2')::integer as layer2_project_count,
  count(*) filter (where layer='layer3')::integer as layer3_project_count,
  count(*) filter (where layer='layer2' and is_archived is not true)::integer as active_layer2_project_count,
  count(*) filter (where layer='layer3' and is_archived is not true)::integer as active_layer3_project_count,
  count(*) filter (where stage='Stage 0')::integer as stage_0_count,
  count(*) filter (where stage='Stage 1')::integer as stage_1_count,
  count(*) filter (where stage='Stage 2')::integer as stage_2_count,
  count(*) filter (where tvs_total_usd is not null)::integer as projects_with_tvs,
  sum(tvs_total_usd) filter (where tvs_total_usd is not null) as all_projects_provider_reported_tvs_sum_usd,
  sum(tvs_total_usd) filter (where tvs_total_usd is not null and is_archived is not true) as active_projects_provider_reported_tvs_sum_usd,
  count(*) filter (where is_archived is true)::integer as archived_project_count,
  count(*) filter (where is_under_review is true)::integer as under_review_count
from rows_at_latest;
revoke all on public.v_ethbeat_latest_layer2_summary from public, anon, authenticated;
grant select on public.v_ethbeat_latest_layer2_summary to service_role;
comment on view public.v_ethbeat_latest_layer2_summary is 'Service-role-only aggregate of latest ETHBEAT rollup project snapshot. TVS sums are provider-reported and not independently verified.';
