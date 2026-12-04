create table if not exists public.evm_chain_registry_worker_lock (
 id smallint primary key check (id = 1),
 lock_owner uuid,
 locked_until timestamptz,
 updated_at timestamptz not null default now()
);
insert into public.evm_chain_registry_worker_lock(id) values(1) on conflict(id) do nothing;
alter table public.evm_chain_registry_worker_lock enable row level security;
revoke all on public.evm_chain_registry_worker_lock from anon,authenticated;
grant all on public.evm_chain_registry_worker_lock to service_role;
