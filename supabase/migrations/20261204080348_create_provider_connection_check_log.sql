create table if not exists public.provider_connection_checks (
  id uuid primary key default gen_random_uuid(),
  provider_slug text not null,
  checked_at timestamptz not null default now(),
  http_status integer,
  authenticated boolean not null default false,
  outcome text not null,
  safe_detail text,
  metadata jsonb not null default '{}'::jsonb
);
alter table public.provider_connection_checks enable row level security;
revoke all on public.provider_connection_checks from anon, authenticated;
grant select, insert on public.provider_connection_checks to service_role;
create index if not exists provider_connection_checks_provider_checked_idx
  on public.provider_connection_checks(provider_slug, checked_at desc);
