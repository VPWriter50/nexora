create table if not exists public.cosmos_chain_registry_sync_queue (
  id uuid primary key default gen_random_uuid(),
  registry_path text not null unique,
  status text not null default 'queued' check (status in ('queued','running','completed','retry','skipped')),
  attempts integer not null default 0,
  last_error text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cosmos_chain_registry_queue_work_idx
  on public.cosmos_chain_registry_sync_queue(status, updated_at)
  where status in ('queued','retry');

create table if not exists public.cosmos_chain_registry_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id),
  registry_path text not null,
  chain_name text not null,
  pretty_name text,
  chain_type text,
  chain_id text,
  chain_status text,
  network_type text,
  website_url text,
  bech32_prefix text,
  native_denom text,
  apis jsonb not null default '{}'::jsonb,
  explorers jsonb not null default '[]'::jsonb,
  assetlist jsonb,
  raw_payload jsonb not null,
  source_revision text,
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists cosmos_chain_registry_latest_idx
  on public.cosmos_chain_registry_snapshots(registry_path, observed_at desc);
create index if not exists cosmos_chain_registry_chain_id_idx
  on public.cosmos_chain_registry_snapshots(chain_id) where chain_id is not null;

create table if not exists public.cosmos_chain_registry_worker_lock (
  id integer primary key check (id=1),
  lock_owner uuid,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.cosmos_chain_registry_worker_lock(id) values (1) on conflict (id) do nothing;

alter table public.cosmos_chain_registry_sync_queue enable row level security;
alter table public.cosmos_chain_registry_snapshots enable row level security;
alter table public.cosmos_chain_registry_worker_lock enable row level security;
revoke all on public.cosmos_chain_registry_sync_queue from anon, authenticated;
revoke all on public.cosmos_chain_registry_snapshots from anon, authenticated;
revoke all on public.cosmos_chain_registry_worker_lock from anon, authenticated;
grant all on public.cosmos_chain_registry_sync_queue to service_role;
grant all on public.cosmos_chain_registry_snapshots to service_role;
grant all on public.cosmos_chain_registry_worker_lock to service_role;

create or replace view public.v_cosmos_chain_registry_latest
with (security_invoker=true) as
select distinct on (s.registry_path)
  s.registry_path, s.chain_name, s.pretty_name, s.chain_type, s.chain_id,
  s.chain_status, s.network_type, s.website_url, s.bech32_prefix,
  s.native_denom, s.apis, s.explorers, s.assetlist, s.source_revision, s.observed_at
from public.cosmos_chain_registry_snapshots s
order by s.registry_path, s.observed_at desc;
revoke all on public.v_cosmos_chain_registry_latest from anon, authenticated;
grant select on public.v_cosmos_chain_registry_latest to service_role;

insert into public.data_providers
(name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes,updated_at)
values
('Cosmos Chain Registry','cosmos_chain_registry','community_metadata','https://github.com/cosmos/chain-registry','https://github.com/cosmos/chain-registry/blob/master/README.md','public_repository_internal_review_only',true,true,
'Community-maintained chain and asset metadata. Repository declares CC-BY-4.0 attribution. Internal review only until field-level validation and redistribution assessment; chain metadata is not proof of endpoint uptime, security, chain legitimacy, or operational status.',now())
on conflict (slug) do update set
name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,
api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,
is_active=true,attribution_required=true,notes=excluded.notes,updated_at=now();

select cron.schedule('nexora-cosmos-chain-registry-every-10m','*/10 * * * *',
  $job$select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-cosmos-chain-registry',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),
    body := '{}'::jsonb, timeout_milliseconds := 90000
  );$job$)
where not exists (select 1 from cron.job where jobname='nexora-cosmos-chain-registry-every-10m');

-- Ensure the schedule uses the project's established scheduler credentials.
select cron.alter_job(24, schedule := '*/10 * * * *',
  command := $job$select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-cosmos-chain-registry',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),
    body := '{}'::jsonb, timeout_milliseconds := 90000
  );$job$);