-- NEXORA provider intelligence: evidence-backed directory and review history
-- REVIEW ONLY. Requires supabase/proposed/research-access.sql first.
-- Do not apply to production until the complete migration set is reviewed and rehearsed.
-- No provider is seeded or marked verified by this migration.

begin;

create table if not exists public.provider_directory (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+([a-z0-9-]*[a-z0-9])?$'),
  name text not null check (length(trim(name)) between 1 and 160),
  category text not null check (category in (
    'Exchange','DEX','Wallet','Analytics','Explorer','Security','Infrastructure',
    'Bridge','Converter','Portfolio','Staking','Developer','Tax','NFT','Governance','Research'
  )),
  official_url text not null check (official_url ~ '^https://[^[:space:]]+$'),
  summary text not null default '',
  custody_model text not null default 'unknown'
    check (custody_model in ('custodial','non_custodial','hybrid','protocol_interface','unknown')),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','disputed','stale')),
  verification_scope_country char(2)
    check (verification_scope_country is null or verification_scope_country ~ '^[A-Z]{2}$'),
  regional_availability text not null default 'not_assessed'
    check (regional_availability in ('not_assessed','available','restricted','unavailable','varies')),
  last_reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_published_must_be_verified check (not published or verification_status = 'verified'),
  constraint provider_verified_scope_required check (
    verification_status <> 'verified' or
    (verification_scope_country is not null and last_reviewed_at is not null and reviewed_by is not null)
  )
);

create table if not exists public.provider_evidence (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_directory(id) on delete cascade,
  evidence_type text not null check (evidence_type in (
    'official_homepage','fees','supported_networks','regional_availability',
    'custody_model','security_documentation','terms','other'
  )),
  evidence_outcome text not null default 'context_only'
    check (evidence_outcome in ('supports','contradicts','context_only')),
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  source_url text not null check (source_url ~ '^https://[^[:space:]]+$'),
  source_title text not null check (length(trim(source_title)) between 1 and 240),
  source_published_at timestamptz,
  checked_at timestamptz not null default now(),
  checked_by uuid not null references auth.users(id) on delete restrict,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists provider_evidence_provider_scope_idx
  on public.provider_evidence(provider_id, country_code, evidence_type, checked_at desc);
create index if not exists provider_directory_public_category_idx
  on public.provider_directory(category, name) where published = true;

create table if not exists public.provider_review_events (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_directory(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null check (event_type in (
    'created','evidence_added','status_changed','scope_changed','published','unpublished','review_note'
  )),
  previous_status text,
  new_status text,
  country_code char(2) check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists provider_review_events_provider_created_idx
  on public.provider_review_events(provider_id, created_at desc);

-- "Verified" means a narrowly scoped country review with current primary evidence
-- for homepage, fees, supported networks, custody model and regional availability.
-- It is not a security audit, licensing opinion or global availability guarantee.
create or replace function nexora_private.provider_verification_evidence_complete(
  target_provider uuid, target_country char(2)
) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $function$
  select count(distinct evidence_type) = 5
  from public.provider_evidence
  where provider_id = target_provider
    and country_code = target_country
    and evidence_outcome = 'supports'
    and checked_at >= now() - interval '90 days'
    and checked_at <= now() + interval '5 minutes'
    and evidence_type in (
      'official_homepage','fees','supported_networks',
      'regional_availability','custody_model'
    );
$function$;

revoke all on function nexora_private.provider_verification_evidence_complete(uuid, char) from public, anon, authenticated;
grant execute on function nexora_private.provider_verification_evidence_complete(uuid, char) to authenticated;

create or replace function nexora_private.guard_provider_verified_status()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, nexora_private
as $function$
begin
  if new.verification_status = 'verified' then
    if new.verification_scope_country is null or new.last_reviewed_at is null or new.reviewed_by is null then
      raise exception 'Verified provider records require a country scope, review timestamp and reviewer';
    end if;
    if not nexora_private.provider_verification_evidence_complete(new.id, new.verification_scope_country) then
      raise exception 'Verified status requires five current supporting evidence categories for the selected country';
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$function$;

revoke all on function nexora_private.guard_provider_verified_status() from public, anon, authenticated;
drop trigger if exists provider_directory_verified_guard on public.provider_directory;
create trigger provider_directory_verified_guard
before insert or update on public.provider_directory
for each row execute function nexora_private.guard_provider_verified_status();

alter table public.provider_directory enable row level security;
alter table public.provider_evidence enable row level security;
alter table public.provider_review_events enable row level security;

drop policy if exists "Public read published provider directory" on public.provider_directory;
create policy "Public read published provider directory"
  on public.provider_directory for select to anon, authenticated
  using (published = true);
drop policy if exists "NEXORA staff read provider directory" on public.provider_directory;
create policy "NEXORA staff read provider directory"
  on public.provider_directory for select to authenticated
  using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "NEXORA analysts manage provider directory" on public.provider_directory;
create policy "NEXORA analysts manage provider directory"
  on public.provider_directory for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "NEXORA staff read provider evidence" on public.provider_evidence;
create policy "NEXORA staff read provider evidence"
  on public.provider_evidence for select to authenticated
  using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "NEXORA analysts add provider evidence" on public.provider_evidence;
create policy "NEXORA analysts add provider evidence"
  on public.provider_evidence for insert to authenticated
  with check (
    checked_by = (select auth.uid())
    and nexora_private.has_any_role(array['admin','analyst'])
  );

drop policy if exists "NEXORA staff read provider review events" on public.provider_review_events;
create policy "NEXORA staff read provider review events"
  on public.provider_review_events for select to authenticated
  using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "NEXORA analysts append provider review events" on public.provider_review_events;
create policy "NEXORA analysts append provider review events"
  on public.provider_review_events for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and nexora_private.has_any_role(array['admin','analyst'])
  );

revoke all on public.provider_directory, public.provider_evidence, public.provider_review_events from anon, authenticated;
grant select on public.provider_directory to anon, authenticated;
grant insert, update on public.provider_directory to authenticated;
grant select, insert on public.provider_evidence to authenticated;
grant select, insert on public.provider_review_events to authenticated;

-- Verification: all three tables must have RLS enabled; public can only read
-- published directory rows; evidence and review history remain staff-only.
select c.relname as table_name, c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select,
  has_table_privilege('authenticated', c.oid, 'insert') as authenticated_can_insert
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('provider_directory','provider_evidence','provider_review_events')
order by c.relname;

commit;
