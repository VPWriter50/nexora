-- NEXORA official funding programme and application-round review model
-- REVIEW ONLY. Requires research-access.sql and intelligence-ingestion.sql.
-- Keep all candidates private until staff verifies the official source and rights.
begin;

create table if not exists public.funding_programmes (
  id uuid primary key default gen_random_uuid(),
  source_slug text not null unique check (source_slug ~ '^[a-z0-9]+([a-z0-9-]*[a-z0-9])?$'),
  programme_name text not null check (length(btrim(programme_name)) between 1 and 240),
  programme_owner text not null check (length(btrim(programme_owner)) between 1 and 180),
  ecosystem text,
  programme_type text not null,
  official_programme_url text not null check (official_programme_url ~ '^https://[^[:space:]]+$'),
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  terms_review_status text not null default 'pending'
    check (terms_review_status in ('pending','approved','restricted','denied')),
  display_rights_status text not null default 'pending'
    check (display_rights_status in ('pending','approved','restricted','denied')),
  terms_review_evidence_url text check (terms_review_evidence_url is null or terms_review_evidence_url ~ '^https://[^[:space:]]+$'),
  terms_review_notes text,
  display_rights_evidence_url text check (display_rights_evidence_url is null or display_rights_evidence_url ~ '^https://[^[:space:]]+$'),
  display_rights_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Additive/idempotent review-evidence columns for existing installations.
alter table public.funding_programmes
  add column if not exists terms_review_evidence_url text,
  add column if not exists terms_review_notes text,
  add column if not exists display_rights_evidence_url text,
  add column if not exists display_rights_notes text;
alter table public.funding_programmes
  drop constraint if exists funding_programmes_publish_gate;
alter table public.funding_programmes
  add constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and length(btrim(coalesce(evidence_excerpt,''))) >= 20
      and terms_review_status = 'approved'
      and terms_review_evidence_url is not null
      and terms_review_evidence_url like 'https://%'
      and position(' ' in terms_review_evidence_url) = 0
      and length(btrim(coalesce(terms_review_notes,''))) >= 20
      and display_rights_status = 'approved'
      and display_rights_evidence_url is not null
      and display_rights_evidence_url like 'https://%'
      and position(' ' in display_rights_evidence_url) = 0
      and length(btrim(coalesce(display_rights_notes,''))) >= 20
      and reviewed_by is not null
      and reviewed_at is not null
    )
  );

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
),
  terms_review_notes text,
  display_rights_evidence_url text check (display_rights_evidence_url is null or display_rights_evidence_url ~ '^https://[^[:space:]]+
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and terms_review_status = 'approved'
      and display_rights_status = 'approved'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
),
  display_rights_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and terms_review_status = 'approved'
      and display_rights_status = 'approved'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;

      and length(btrim(coalesce(terms_review_notes,''))) >= 20
      and display_rights_status = 'approved'
      and display_rights_evidence_url ~ '^https://[^[:space:]]+$'
      and length(btrim(coalesce(display_rights_notes,''))) >= 20
      and reviewed_by is not null
      and reviewed_at is not null
    )
  );

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
),
  terms_review_notes text,
  display_rights_evidence_url text check (display_rights_evidence_url is null or display_rights_evidence_url ~ '^https://[^[:space:]]+
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and terms_review_status = 'approved'
      and display_rights_status = 'approved'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
),
  display_rights_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and terms_review_status = 'approved'
      and display_rights_status = 'approved'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;

      and length(btrim(coalesce(display_rights_notes,''))) >= 20
      and reviewed_by is not null
      and reviewed_at is not null
    )
  );

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
),
  terms_review_notes text,
  display_rights_evidence_url text check (display_rights_evidence_url is null or display_rights_evidence_url ~ '^https://[^[:space:]]+
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and terms_review_status = 'approved'
      and display_rights_status = 'approved'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
),
  display_rights_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and terms_review_status = 'approved'
      and display_rights_status = 'approved'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;

      and length(btrim(coalesce(terms_review_notes,''))) >= 20
      and display_rights_status = 'approved'
      and display_rights_evidence_url ~ '^https://[^[:space:]]+$'
      and length(btrim(coalesce(display_rights_notes,''))) >= 20
      and reviewed_by is not null
      and reviewed_at is not null
    )
  );

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
),
  terms_review_notes text,
  display_rights_evidence_url text check (display_rights_evidence_url is null or display_rights_evidence_url ~ '^https://[^[:space:]]+
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and terms_review_status = 'approved'
      and display_rights_status = 'approved'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
),
  display_rights_notes text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_programmes_publish_gate check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and source_checked_at is not null
      and terms_review_status = 'approved'
      and display_rights_status = 'approved'
      and reviewed_by is not null
      and reviewed_at is not null
    )
  )
);

create table if not exists public.funding_opportunity_rounds (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.funding_programmes(id) on delete cascade,
  external_round_key text,
  round_name text not null check (length(btrim(round_name)) between 1 and 240),
  official_application_url text check (official_application_url is null or official_application_url ~ '^https://[^[:space:]]+$'),
  official_round_url text not null check (official_round_url ~ '^https://[^[:space:]]+$'),
  status text not null default 'unverified'
    check (status in ('unverified','in_review','open','paused','closed','ended','rejected')),
  deadline_at timestamptz,
  funding_min numeric(20,2) check (funding_min is null or funding_min >= 0),
  funding_max numeric(20,2) check (funding_max is null or funding_max >= 0),
  funding_currency text check (funding_currency is null or funding_currency ~ '^[A-Z]{3}$'),
  funding_terms text,
  geographic_eligibility text,
  applicant_types text[] not null default '{}',
  focus_areas text[] not null default '{}',
  requirements text,
  evidence_excerpt text,
  source_checked_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','rejected')),
  publication_status text not null default 'unpublished'
    check (publication_status in ('unpublished','published')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint funding_round_amount_range check (
    funding_min is null or funding_max is null or funding_max >= funding_min
  ),
  constraint funding_round_publish_gate check (
    publication_status <> 'published'
    or (
      status in ('open','paused','closed','ended')
      and verification_status = 'verified'
      and source_checked_at is not null
      and reviewed_by is not null
      and reviewed_at is not null
      and official_application_url is not null
    )
  ),
  unique (programme_id, external_round_key)
);

create index if not exists funding_programmes_publication_idx
  on public.funding_programmes(publication_status, updated_at desc);
create index if not exists funding_rounds_programme_status_idx
  on public.funding_opportunity_rounds(programme_id, status, deadline_at);

create table if not exists public.funding_opportunity_review_events (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('programme','round')),
  entity_id uuid not null,
  action text not null,
  actor_id uuid references auth.users(id),
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
create index if not exists funding_review_events_entity_idx
  on public.funding_opportunity_review_events(entity_type, entity_id, created_at desc);

alter table public.funding_programmes enable row level security;
alter table public.funding_opportunity_rounds enable row level security;
alter table public.funding_opportunity_review_events enable row level security;

drop policy if exists "Public published funding programmes" on public.funding_programmes;
create policy "Public published funding programmes" on public.funding_programmes
  for select to anon, authenticated using (publication_status = 'published');
drop policy if exists "Staff read funding programmes" on public.funding_programmes;
create policy "Staff read funding programmes" on public.funding_programmes
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding programmes" on public.funding_programmes;
create policy "Analyst manage funding programmes" on public.funding_programmes
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Public published funding rounds" on public.funding_opportunity_rounds;
create policy "Public published funding rounds" on public.funding_opportunity_rounds
  for select to anon, authenticated using (
    publication_status = 'published'
    and exists (
      select 1 from public.funding_programmes p
      where p.id = funding_opportunity_rounds.programme_id
        and p.publication_status = 'published'
    )
  );
drop policy if exists "Staff read funding rounds" on public.funding_opportunity_rounds;
create policy "Staff read funding rounds" on public.funding_opportunity_rounds
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "Analyst manage funding rounds" on public.funding_opportunity_rounds;
create policy "Analyst manage funding rounds" on public.funding_opportunity_rounds
  for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "Staff read funding review events" on public.funding_opportunity_review_events;
create policy "Staff read funding review events" on public.funding_opportunity_review_events
  for select to authenticated using (nexora_private.has_any_role(array['admin','analyst','reviewer']));

revoke all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events from anon, authenticated;
grant select on public.funding_programmes, public.funding_opportunity_rounds to anon, authenticated;
grant select, insert, update on public.funding_programmes, public.funding_opportunity_rounds to authenticated;
grant select on public.funding_opportunity_review_events to authenticated;
grant all on public.funding_programmes, public.funding_opportunity_rounds,
  public.funding_opportunity_review_events to service_role;

create or replace function public.nexora_log_funding_review()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  insert into public.funding_opportunity_review_events
    (entity_type, entity_id, action, actor_id, before_state, after_state)
  values (
    case when tg_table_name = 'funding_programmes' then 'programme' else 'round' end,
    new.id,
    case when tg_op = 'INSERT' then 'created' else 'updated' end,
    auth.uid(),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$function$;
revoke all on function public.nexora_log_funding_review() from public, anon, authenticated;
drop trigger if exists funding_programmes_review_audit on public.funding_programmes;
create trigger funding_programmes_review_audit
  after insert or update on public.funding_programmes
  for each row execute function public.nexora_log_funding_review();
drop trigger if exists funding_rounds_review_audit on public.funding_opportunity_rounds;
create trigger funding_rounds_review_audit
  after insert or update on public.funding_opportunity_rounds
  for each row execute function public.nexora_log_funding_review();

commit;
