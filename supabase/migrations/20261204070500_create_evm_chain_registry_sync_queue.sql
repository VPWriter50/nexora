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
