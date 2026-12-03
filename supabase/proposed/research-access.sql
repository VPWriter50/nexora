-- NEXORA authenticated research roles and publication policies
-- REVIEW ONLY. Apply only after security-hardening.sql is rehearsed successfully.
-- No role is assigned automatically. Bootstrap the first admin manually after
-- the owner has created and verified their Supabase Auth account.

begin;

create schema if not exists nexora_private;
revoke all on schema nexora_private from public, anon, authenticated;
grant usage on schema nexora_private to authenticated;

create table if not exists nexora_private.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','analyst','reviewer')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  primary key (user_id, role)
);
alter table nexora_private.user_roles enable row level security;
revoke all on table nexora_private.user_roles from public, anon, authenticated;

create or replace function nexora_private.has_any_role(required_roles text[])
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, nexora_private
as $function$
  select exists (
    select 1
    from nexora_private.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role = any(required_roles)
  );
$function$;

revoke all on function nexora_private.has_any_role(text[]) from public, anon, authenticated;
grant execute on function nexora_private.has_any_role(text[]) to authenticated;

-- Staff can read the internal research workspace.
do $$
declare
  t text;
  staff_tables text[] := array[
    'projects','founders','project_founders','investors','funding_rounds',
    'funding_investors','campaigns','tokens','research_sources','evidence',
    'project_updates','research_reports','narratives','project_narratives',
    'token_unlocks','project_metrics_snapshots','ingestion_runs','ingestion_records'
  ];
begin
  foreach t in array staff_tables loop
    execute format('drop policy if exists "NEXORA staff read" on public.%I', t);
    execute format(
      'create policy "NEXORA staff read" on public.%I for select to authenticated using (nexora_private.has_any_role(array[''admin'',''analyst'',''reviewer'']))',
      t
    );
    execute format('drop policy if exists "NEXORA analyst write" on public.%I', t);
    execute format(
      'create policy "NEXORA analyst write" on public.%I for insert to authenticated with check (nexora_private.has_any_role(array[''admin'',''analyst'']))',
      t
    );
    execute format('drop policy if exists "NEXORA analyst update" on public.%I', t);
    execute format(
      'create policy "NEXORA analyst update" on public.%I for update to authenticated using (nexora_private.has_any_role(array[''admin'',''analyst''])) with check (nexora_private.has_any_role(array[''admin'',''analyst'']))',
      t
    );
    execute format('drop policy if exists "NEXORA admin delete" on public.%I', t);
    execute format(
      'create policy "NEXORA admin delete" on public.%I for delete to authenticated using (nexora_private.has_any_role(array[''admin'']))',
      t
    );
  end loop;
end $$;

grant select, insert, update, delete on
  public.projects, public.founders, public.project_founders, public.investors,
  public.funding_rounds, public.funding_investors, public.campaigns,
  public.tokens, public.research_sources, public.evidence, public.project_updates,
  public.research_reports, public.narratives, public.project_narratives,
  public.token_unlocks, public.project_metrics_snapshots,
  public.ingestion_runs, public.ingestion_records
to authenticated;

-- Reviewers may change editorial decisions but cannot create or delete records.
do $$
declare t text;
begin
  foreach t in array array['evidence','research_reports','campaigns'] loop
    execute format('drop policy if exists "NEXORA reviewer editorial update" on public.%I', t);
    execute format(
      'create policy "NEXORA reviewer editorial update" on public.%I for update to authenticated using (nexora_private.has_any_role(array[''admin'',''reviewer''])) with check (nexora_private.has_any_role(array[''admin'',''reviewer'']))',
      t
    );
  end loop;
end $$;

-- Public directory surface. Internal sources, evidence, analyst notes, ingestion
-- records and unpublished reports remain private to staff/service_role.
grant select on
  public.projects, public.project_ecosystems, public.founders,
  public.project_founders, public.investors, public.funding_rounds,
  public.funding_investors, public.tokens, public.data_providers,
  public.campaigns, public.research_reports, public.token_unlocks
to anon, authenticated;

drop policy if exists "NEXORA public projects" on public.projects;
create policy "NEXORA public projects" on public.projects
  for select to anon, authenticated
  using (lower(coalesce(confidence_level,'')) in ('verified','corroborated','confirmed'));

drop policy if exists "NEXORA public project ecosystems" on public.project_ecosystems;
create policy "NEXORA public project ecosystems" on public.project_ecosystems
  for select to anon, authenticated
  using (exists (
    select 1 from public.projects p
    where p.id = project_ecosystems.project_id
      and lower(coalesce(p.confidence_level,'')) in ('verified','corroborated','confirmed')
  ));

drop policy if exists "NEXORA public founders" on public.founders;
create policy "NEXORA public founders" on public.founders
  for select to anon, authenticated
  using (exists (
    select 1 from public.project_founders pf
    join public.projects p on p.id = pf.project_id
    where pf.founder_id = founders.id
      and lower(coalesce(p.confidence_level,'')) in ('verified','corroborated','confirmed')
  ));

drop policy if exists "NEXORA public project founders" on public.project_founders;
create policy "NEXORA public project founders" on public.project_founders
  for select to anon, authenticated
  using (exists (
    select 1 from public.projects p
    where p.id = project_founders.project_id
      and lower(coalesce(p.confidence_level,'')) in ('verified','corroborated','confirmed')
  ));

drop policy if exists "NEXORA public investors" on public.investors;
create policy "NEXORA public investors" on public.investors
  for select to anon, authenticated using (true);

drop policy if exists "NEXORA public funding rounds" on public.funding_rounds;
create policy "NEXORA public funding rounds" on public.funding_rounds
  for select to anon, authenticated
  using (exists (
    select 1 from public.projects p
    where p.id = funding_rounds.project_id
      and lower(coalesce(p.confidence_level,'')) in ('verified','corroborated','confirmed')
  ));

drop policy if exists "NEXORA public funding investors" on public.funding_investors;
create policy "NEXORA public funding investors" on public.funding_investors
  for select to anon, authenticated
  using (exists (
    select 1 from public.funding_rounds fr
    join public.projects p on p.id = fr.project_id
    where fr.id = funding_investors.funding_round_id
      and lower(coalesce(p.confidence_level,'')) in ('verified','corroborated','confirmed')
  ));

drop policy if exists "NEXORA public tokens" on public.tokens;
create policy "NEXORA public tokens" on public.tokens
  for select to anon, authenticated using (true);

drop policy if exists "NEXORA public providers" on public.data_providers;
create policy "NEXORA public providers" on public.data_providers
  for select to anon, authenticated using (true);

drop policy if exists "NEXORA published campaigns" on public.campaigns;
create policy "NEXORA published campaigns" on public.campaigns
  for select to anon, authenticated
  using (lower(coalesce(confidence_level,'')) in ('verified','corroborated','confirmed'));

drop policy if exists "NEXORA published reports" on public.research_reports;
create policy "NEXORA published reports" on public.research_reports
  for select to anon, authenticated
  using (lower(coalesce(publication_status,'')) = 'published');

drop policy if exists "NEXORA verified unlocks" on public.token_unlocks;
create policy "NEXORA verified unlocks" on public.token_unlocks
  for select to anon, authenticated
  using (lower(coalesce(verification_status,'')) in ('verified','corroborated','confirmed'));

commit;


-- Browser-safe role introspection for the authenticated research workspace.
create or replace function public.nexora_my_roles()
returns text[]
language sql
stable
security definer
set search_path = pg_catalog, nexora_private
as $function$
  select coalesce(array_agg(ur.role order by ur.role), array[]::text[])
  from nexora_private.user_roles ur
  where ur.user_id = (select auth.uid());
$function$;
revoke all on function public.nexora_my_roles() from public, anon;
grant execute on function public.nexora_my_roles() to authenticated;

-- First-admin bootstrap (run manually only after the founder signs up):
-- insert into nexora_private.user_roles (user_id, role)
-- select id, 'admin' from auth.users where lower(email)=lower('<founder-login-email>')
-- on conflict do nothing;
--
-- Verification:
-- select role, count(*) from nexora_private.user_roles group by role;
-- select schemaname, tablename, policyname, roles, cmd
-- from pg_policies where schemaname='public' order by tablename, policyname;
-- Verify that anon cannot select internal research_sources/evidence and can read
-- only approved public directory/report/campaign/unlock rows.


-- Enforce reviewer field boundaries at the database layer. RLS is row-scoped;
-- this trigger makes the editorial-only contract enforceable for reviewer-only
-- identities. Admins/analysts retain their normal full-update workflow.
create or replace function public.nexora_guard_reviewer_updates()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, nexora_private
as $function$
begin
  -- Trusted server-side ingestion uses service_role and must not be blocked by
  -- the reviewer-only browser field boundary. This role bypasses RLS by design.
  if current_user = 'service_role' then
    return new;
  end if;

  if nexora_private.has_any_role(array['admin','analyst']) then
    return new;
  end if;

  if not nexora_private.has_any_role(array['reviewer']) then
    raise insufficient_privilege using message = 'NEXORA reviewer role required';
  end if;

  if tg_table_name = 'evidence' then
    if (to_jsonb(new) - 'verification_status' - 'verified_at')
       is distinct from
       (to_jsonb(old) - 'verification_status' - 'verified_at') then
      raise insufficient_privilege using
        message = 'Reviewers may only change evidence verification_status';
    end if;
    if new.verification_status is distinct from old.verification_status then
      new.verified_at := case
        when lower(coalesce(new.verification_status,'')) in ('verified','corroborated')
          then now()
        else null
      end;
    else
      new.verified_at := old.verified_at;
    end if;
    return new;
  elsif tg_table_name = 'research_reports' then
    if (to_jsonb(new) - 'publication_status' - 'published_at')
       is distinct from
       (to_jsonb(old) - 'publication_status' - 'published_at') then
      raise insufficient_privilege using
        message = 'Reviewers may only change research report publication_status';
    end if;
    if new.publication_status is distinct from old.publication_status then
      new.published_at := case
        when lower(coalesce(new.publication_status,'')) = 'published' then now()
        else null
      end;
    else
      new.published_at := old.published_at;
    end if;
    return new;
  elsif tg_table_name = 'campaigns' then
    if (to_jsonb(new) - 'confidence_level')
       is distinct from
       (to_jsonb(old) - 'confidence_level') then
      raise insufficient_privilege using
        message = 'Reviewers may only change campaign confidence_level';
    end if;
    return new;
  end if;

  raise insufficient_privilege using message = 'Unsupported reviewer update target';
end;
$function$;

revoke all on function public.nexora_guard_reviewer_updates() from public, anon, authenticated;

drop trigger if exists nexora_reviewer_field_guard on public.evidence;
create trigger nexora_reviewer_field_guard
before update on public.evidence
for each row execute function public.nexora_guard_reviewer_updates();

drop trigger if exists nexora_reviewer_field_guard on public.research_reports;
create trigger nexora_reviewer_field_guard
before update on public.research_reports
for each row execute function public.nexora_guard_reviewer_updates();

drop trigger if exists nexora_reviewer_field_guard on public.campaigns;
create trigger nexora_reviewer_field_guard
before update on public.campaigns
for each row execute function public.nexora_guard_reviewer_updates();
