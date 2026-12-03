-- Isolated PostgreSQL fixture for proposed NEXORA migration rehearsal.
-- This is disposable test schema only; never run against the production project.
create extension if not exists pgcrypto;

do $fixture$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname='supabase_admin') then create role supabase_admin nologin; end if;
end $fixture$;

-- Reproduce the live project's broad default ACLs so hardening must remove
-- both existing grants and future-object grants for each relevant owner.
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated;
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated;
alter default privileges for role supabase_admin in schema public grant all on tables to anon, authenticated;
alter default privileges for role supabase_admin in schema public grant all on sequences to anon, authenticated;
alter default privileges for role supabase_admin in schema public grant execute on functions to anon, authenticated;
alter default privileges for role postgres grant execute on functions to anon, authenticated;
alter default privileges for role supabase_admin grant execute on functions to anon, authenticated;

create schema if not exists auth;
create table auth.users(id uuid primary key, email text unique);
create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

create or replace function public.rls_auto_enable() returns event_trigger
language plpgsql
as $rls$ begin null; end $rls$;
create event trigger ensure_rls on ddl_command_end execute function public.rls_auto_enable();

create table public.ecosystems(id uuid primary key default gen_random_uuid(), name text);
create table public.ecosystem_metrics_snapshots(id uuid primary key default gen_random_uuid(), ecosystem_id uuid, provider_id uuid);
create table public.projects(id uuid primary key default gen_random_uuid(), name text, slug text, website_url text, confidence_level text);
create table public.project_ecosystems(project_id uuid references public.projects(id) on delete cascade, ecosystem_id uuid references public.ecosystems(id) on delete cascade);
create table public.founders(id uuid primary key default gen_random_uuid(), name text);
create table public.project_founders(project_id uuid references public.projects(id) on delete cascade, founder_id uuid references public.founders(id) on delete cascade);
create table public.investors(id uuid primary key default gen_random_uuid(), name text);
create table public.funding_rounds(id uuid primary key default gen_random_uuid(), project_id uuid, status text);
create table public.funding_investors(funding_round_id uuid references public.funding_rounds(id) on delete cascade, investor_id uuid references public.investors(id) on delete cascade);
create table public.campaigns(id uuid primary key default gen_random_uuid(), project_id uuid, campaign_name text, campaign_type text, description text, start_date date, end_date date, participation_url text, reward_details text, eligibility_details text, status text, confidence_level text, created_at timestamptz default now());
create table public.tokens(id uuid primary key default gen_random_uuid(), project_id uuid, name text, symbol text, contract_address text, listing_status text);
create table public.research_sources(id uuid primary key default gen_random_uuid());
create table public.evidence(id uuid primary key default gen_random_uuid(), project_id uuid, source_id uuid, claim text, evidence_type text, verification_status text, confidence_score numeric, analyst_notes text, verified_at timestamptz, created_at timestamptz default now());
create table public.project_updates(id uuid primary key default gen_random_uuid(), project_id uuid references public.projects(id) on delete cascade, source_id uuid references public.research_sources(id));
create table public.research_reports(id uuid primary key default gen_random_uuid(), project_id uuid, title text, slug text, summary text, content text, research_type text, analyst_name text, publication_status text, published_at timestamptz, created_at timestamptz default now());
create table public.narratives(id uuid primary key default gen_random_uuid(), parent_narrative_id uuid references public.narratives(id) on delete set null);
create table public.project_narratives(id uuid primary key default gen_random_uuid());
create table public.token_unlocks(id uuid primary key default gen_random_uuid(), token_id uuid references public.tokens(id) on delete cascade, source_id uuid references public.research_sources(id) on delete set null, verification_status text);
create table public.project_metrics_snapshots(id uuid primary key default gen_random_uuid(), project_id uuid references public.projects(id) on delete cascade, token_id uuid references public.tokens(id) on delete set null, provider_id uuid);
create table public.ingestion_runs(id uuid primary key default gen_random_uuid());
create table public.data_providers(
 id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
 provider_type text, website_url text, api_documentation_url text, access_type text,
 is_active boolean, attribution_required boolean, notes text, created_at timestamptz default now(), updated_at timestamptz default now()
);
alter table public.project_metrics_snapshots add constraint project_metrics_snapshots_provider_id_fkey foreign key (provider_id) references public.data_providers(id) on delete set null;

create table public.ingestion_records(
 id uuid primary key default gen_random_uuid(), run_id uuid, provider_id uuid, external_record_id text,
 record_type text not null, source_url text, raw_payload jsonb, normalized_payload jsonb,
 processing_status text, processing_notes text, collected_at timestamptz default now(), processed_at timestamptz
);
create table public.token_market_snapshots(
 id uuid primary key default gen_random_uuid(), token_id uuid, price_usd numeric, observed_at timestamptz default now()
);

alter table public.ecosystems enable row level security;
alter table public.ecosystem_metrics_snapshots enable row level security;
alter table public.projects enable row level security;
alter table public.project_ecosystems enable row level security;
alter table public.founders enable row level security;
alter table public.project_founders enable row level security;
alter table public.investors enable row level security;
alter table public.funding_rounds enable row level security;
alter table public.funding_investors enable row level security;
alter table public.campaigns enable row level security;
alter table public.tokens enable row level security;
alter table public.research_sources enable row level security;
alter table public.evidence enable row level security;
alter table public.project_updates enable row level security;
alter table public.research_reports enable row level security;
alter table public.narratives enable row level security;
alter table public.project_narratives enable row level security;
alter table public.token_unlocks enable row level security;
alter table public.project_metrics_snapshots enable row level security;
alter table public.ingestion_runs enable row level security;
alter table public.ingestion_records enable row level security;
alter table public.data_providers enable row level security;
alter table public.token_market_snapshots enable row level security;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on tables to service_role;
alter default privileges for role postgres in schema public grant all on sequences to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
