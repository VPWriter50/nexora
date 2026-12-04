create table if not exists public.evm_chain_registry_snapshots (
 id uuid primary key default gen_random_uuid(),
 provider_id uuid not null references public.data_providers(id),
 chain_id bigint not null,
 chain_name text not null,
 short_name text,
 chain_symbol text,
 native_currency_name text,
 native_currency_decimals integer,
 info_url text,
 website_url text,
 explorers jsonb not null default '[]'::jsonb,
 faucets jsonb not null default '[]'::jsonb,
 features jsonb not null default '[]'::jsonb,
 parent_chain jsonb,
 chain_status text,
 red_flags jsonb not null default '[]'::jsonb,
 raw_payload jsonb not null,
 observed_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 constraint evm_chain_registry_snapshots_decimals_check check (native_currency_decimals is null or native_currency_decimals between 0 and 36),
 constraint evm_chain_registry_snapshots_status_check check (chain_status is null or chain_status in ('active','deprecated','incubating'))
);
create index if not exists evm_chain_registry_snapshots_latest_idx on public.evm_chain_registry_snapshots(chain_id,observed_at desc);
create index if not exists evm_chain_registry_snapshots_status_idx on public.evm_chain_registry_snapshots(chain_status,observed_at desc);
alter table public.evm_chain_registry_snapshots enable row level security;
revoke all on public.evm_chain_registry_snapshots from anon,authenticated;
grant all on public.evm_chain_registry_snapshots to service_role;
insert into public.data_providers(name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values('Ethereum Chain Registry','ethereum_chain_registry','open_chain_metadata','https://github.com/ethereum-lists/chains','https://github.com/ethereum-lists/chains#readme','public_static_json_mit',true,true,'Public EVM chain metadata catalogue. Repository is MIT licensed; preserve the MIT copyright and permission notice in NEXORA source credits. Community-maintained metadata, not an endorsement or security assessment.')
on conflict(slug) do update set name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,is_active=true,attribution_required=true,notes=excluded.notes,updated_at=now();
create table if not exists public.evm_chain_registry_sync_queue (
 id uuid primary key default gen_random_uuid(),
 chain_file text not null unique,
 chain_id bigint,
 status text not null default 'queued' check(status in ('queued','completed','retry','skipped')),
 attempts integer not null default 0,
 last_error text,
 last_synced_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists evm_chain_registry_sync_queue_status_idx on public.evm_chain_registry_sync_queue(status,created_at);
alter table public.evm_chain_registry_sync_queue enable row level security;
revoke all on public.evm_chain_registry_sync_queue from anon,authenticated;
grant all on public.evm_chain_registry_sync_queue to service_role;
create or replace view public.v_evm_chain_registry_latest with (security_invoker=true) as
select distinct on(chain_id) chain_id,chain_name,short_name,chain_symbol,native_currency_name,native_currency_decimals,info_url,website_url,explorers,faucets,features,parent_chain,chain_status,red_flags,observed_at from public.evm_chain_registry_snapshots order by chain_id,observed_at desc,id desc;
revoke all on public.v_evm_chain_registry_latest from anon,authenticated;
grant select on public.v_evm_chain_registry_latest to service_role;
