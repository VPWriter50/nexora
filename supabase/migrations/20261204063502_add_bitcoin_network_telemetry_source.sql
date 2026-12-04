insert into public.data_providers
  (name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values
  ('Mempool.space','mempool_space','Bitcoin network telemetry','https://mempool.space/','https://mempool.space/docs/api/rest','public_no_key_rate_limited_license_review',true,true,
   'Low-frequency internal Bitcoin network telemetry: mempool backlog, fee estimates, block tip, difficulty adjustment and network hashrate. Public API documentation confirms rate limits and HTTP 429 responses but does not publish a numeric quota. Keep polling conservative. Public-facing commercial display and redistribution permissions have not been independently confirmed; do not expose these snapshots publicly until terms are clarified. Attribute the provider on the Sources & credits page.')
on conflict (slug) do update set
  name=excluded.name, provider_type=excluded.provider_type, website_url=excluded.website_url,
  api_documentation_url=excluded.api_documentation_url, access_type=excluded.access_type,
  is_active=true, attribution_required=true, notes=excluded.notes, updated_at=now();

create table if not exists public.bitcoin_network_metric_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  metric_key text not null,
  metric_value numeric,
  metric_unit text,
  source_timestamp timestamptz,
  raw_payload jsonb not null default '{}'::jsonb,
  source_url text not null,
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_bitcoin_network_metric_snapshots_latest
  on public.bitcoin_network_metric_snapshots(metric_key, observed_at desc);
create index if not exists idx_bitcoin_network_metric_snapshots_provider
  on public.bitcoin_network_metric_snapshots(provider_id, observed_at desc);
alter table public.bitcoin_network_metric_snapshots enable row level security;
revoke all on public.bitcoin_network_metric_snapshots from anon, authenticated;
grant select, insert, update, delete on public.bitcoin_network_metric_snapshots to service_role;
create or replace view public.v_bitcoin_network_latest_metrics
with (security_invoker=true) as
select distinct on (metric_key) metric_key, metric_value, metric_unit, source_timestamp, observed_at
from public.bitcoin_network_metric_snapshots
order by metric_key, observed_at desc;
revoke all on public.v_bitcoin_network_latest_metrics from public, anon, authenticated;
grant select on public.v_bitcoin_network_latest_metrics to service_role;
