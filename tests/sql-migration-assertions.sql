-- Behavioral assertions for the disposable PostgreSQL migration rehearsal.
\set ON_ERROR_STOP on

do $$
declare n integer;
begin
  select count(*) into n from pg_class c join pg_namespace s on s.oid=c.relnamespace
  where s.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity;
  if n <> 0 then raise exception 'RLS is disabled on % public tables', n; end if;
  if has_table_privilege('anon','public.projects','insert')
     or has_table_privilege('anon','public.projects','update')
     or has_table_privilege('anon','public.projects','delete') then
    raise exception 'Anonymous write privilege remains on projects';
  end if;
  if exists (
    select 1 from information_schema.role_table_grants
    where grantee='anon' and table_schema='public'
      and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER')
  ) then
    raise exception 'Anonymous write-related table grants remain in public schema';
  end if;
  if not has_table_privilege('service_role','public.ingestion_records','insert') then
    raise exception 'Service-role ingestion write grant was not preserved';
  end if;
  if has_function_privilege('anon','public.rls_auto_enable()','execute') then
    raise exception 'Anonymous role can execute the RLS event-trigger helper';
  end if;
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and has_function_privilege('anon',p.oid,'execute')
  ) then
    raise exception 'Anonymous role can execute a public-schema function';
  end if;
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and has_function_privilege('authenticated',p.oid,'execute')
      and p.proname <> 'nexora_my_roles'
  ) then
    raise exception 'Authenticated role can execute an unapproved public-schema function';
  end if;
  if not has_function_privilege('authenticated','public.nexora_my_roles()','execute') then
    raise exception 'Authenticated role cannot call the explicitly approved role-introspection RPC';
  end if;
  if has_schema_privilege('anon','public','CREATE')
     or has_schema_privilege('authenticated','public','CREATE') then
    raise exception 'Client role can create objects in the exposed public schema';
  end if;
  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='S'
      and (
        has_sequence_privilege('anon',c.oid,'USAGE')
        or has_sequence_privilege('anon',c.oid,'SELECT')
        or has_sequence_privilege('anon',c.oid,'UPDATE')
        or has_sequence_privilege('authenticated',c.oid,'USAGE')
        or has_sequence_privilege('authenticated',c.oid,'SELECT')
        or has_sequence_privilege('authenticated',c.oid,'UPDATE')
      )
  ) then
    raise exception 'Client role has an unexpected public sequence privilege';
  end if;
  if exists (
    select 1
    from pg_default_acl d
    left join pg_namespace n on n.oid=d.defaclnamespace
    cross join lateral aclexplode(d.defaclacl) a
    join pg_roles grantee on grantee.oid=a.grantee
    where (d.defaclnamespace=0 or n.nspname='public')
      and d.defaclrole in ('postgres'::regrole,'supabase_admin'::regrole)
      and grantee.rolname in ('anon','authenticated')
  ) then
    raise exception 'Client role remains in a public default ACL for postgres or supabase_admin';
  end if;
  if exists (
    select 1
    from pg_default_acl d
    left join pg_namespace n on n.oid=d.defaclnamespace
    cross join lateral aclexplode(d.defaclacl) a
    where (d.defaclnamespace=0 or n.nspname='public')
      and d.defaclrole='postgres'::regrole
      and d.defaclobjtype='f' and a.grantee=0
      and a.privilege_type='EXECUTE'
  ) then
    raise exception 'PUBLIC retains default EXECUTE on future public-schema functions';
  end if;
  if not exists (select 1 from pg_event_trigger where evtname='ensure_rls' and evtenabled='O') then
    raise exception 'RLS auto-enable event trigger was disabled or removed';
  end if;
  if has_table_privilege('anon','public.ingestion_records','select') then
    raise exception 'Anonymous role can read internal ingestion records';
  end if;
  if has_table_privilege('anon','public.provider_evidence','select') then
    raise exception 'Anonymous role can read provider evidence';
  end if;
  if has_table_privilege('anon','public.funding_opportunity_review_events','select') then
    raise exception 'Anonymous role can read private funding review events';
  end if;
  if has_table_privilege('authenticated','public.provider_directory','delete') then
    raise exception 'Authenticated role can delete provider directory records';
  end if;
  if not has_table_privilege('authenticated','public.watchlists','insert')
     or not has_table_privilege('authenticated','public.alert_rules','insert') then
    raise exception 'Authenticated workspace write grants are missing';
  end if;

  -- Authenticated write grants must be limited to the explicit staff and
  -- owner-scoped workspace tables. No client role needs DDL-adjacent grants.
  if exists (
    select 1 from information_schema.role_table_grants
    where grantee in ('anon','authenticated') and table_schema='public'
      and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')
  ) then
    raise exception 'Client role has an unexpected TRUNCATE/REFERENCES/TRIGGER grant';
  end if;
  if exists (
    select 1 from information_schema.role_table_grants
    where grantee='authenticated' and table_schema='public'
      and privilege_type in ('INSERT','UPDATE','DELETE')
      and table_name not in (
        'projects','founders','project_founders','investors','funding_rounds',
        'funding_investors','campaigns','tokens','research_sources','evidence',
        'project_updates','research_reports','narratives','project_narratives',
        'token_unlocks','project_metrics_snapshots','ingestion_runs',
        'ingestion_records','watchlists','alert_rules','provider_directory',
        'provider_evidence','provider_review_events','alert_notifications',
        'funding_programmes','funding_opportunity_rounds'
      )
  ) then
    raise exception 'Authenticated write grant exists outside the explicit staff/workspace allowlist';
  end if;
  select count(*) into n from public.provider_directory
   where published=false and verification_status='unverified';
  if n <> 44 then raise exception 'Expected 44 private unverified provider drafts, found %',n; end if;
end $$;

-- Test publication inheritance for project-related records.
insert into public.projects(id,name,slug,confidence_level) values
 ('10000000-0000-0000-0000-000000000001','Public reviewed project','public-reviewed','verified'),
 ('10000000-0000-0000-0000-000000000002','Private draft project','private-draft','unverified');
insert into public.founders(id,name) values
 ('20000000-0000-0000-0000-000000000001','Reviewed founder'),
 ('20000000-0000-0000-0000-000000000002','Draft founder');
insert into public.project_founders(project_id,founder_id) values
 ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001'),
 ('10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002');
insert into public.funding_rounds(id,project_id,status) values
 ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','reported'),
 ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','reported');
insert into public.investors(id,name) values
 ('90000000-0000-0000-0000-000000000001','Reviewed investor'),
 ('90000000-0000-0000-0000-000000000002','Draft investor');
insert into public.funding_investors(funding_round_id,investor_id) values
 ('30000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000001'),
 ('30000000-0000-0000-0000-000000000002','90000000-0000-0000-0000-000000000002');
insert into public.campaigns(id,project_id,confidence_level) values
 ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','confirmed'),
 ('40000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','unverified');
insert into public.research_reports(id,publication_status) values
 ('50000000-0000-0000-0000-000000000001','published'),
 ('50000000-0000-0000-0000-000000000002','draft');
insert into public.token_unlocks(id,verification_status) values
 ('60000000-0000-0000-0000-000000000001','verified'),
 ('60000000-0000-0000-0000-000000000002','unverified');

set role anon;
do $$
declare n integer;
begin
  select count(*) into n from public.projects;
  if n <> 1 then raise exception 'Anonymous project visibility should contain only one verified project, found %',n; end if;
  select count(*) into n from public.founders;
  if n <> 1 then raise exception 'Anonymous founder visibility should inherit project review, found %',n; end if;
  select count(*) into n from public.funding_rounds;
  if n <> 1 then raise exception 'Anonymous funding visibility should inherit project review, found %',n; end if;
  select count(*) into n from public.funding_investors;
  if n <> 1 then raise exception 'Anonymous funding-investor visibility should inherit project review, found %',n; end if;
  select count(*) into n from public.campaigns;
  if n <> 1 then raise exception 'Anonymous campaign visibility should contain only confirmed rows, found %',n; end if;
  select count(*) into n from public.research_reports;
  if n <> 1 then raise exception 'Anonymous report visibility should contain only published rows, found %',n; end if;
  select count(*) into n from public.token_unlocks;
  if n <> 1 then raise exception 'Anonymous unlock visibility should contain only verified rows, found %',n; end if;
end $$;
reset role;

-- Set up two isolated auth users and one admin role.
insert into auth.users(id,email) values
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','admin@example.test'),
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','member@example.test'),
 ('cccccccc-cccc-cccc-cccc-cccccccccccc','reviewer-analyst@example.test');
insert into nexora_private.user_roles(user_id,role) values
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','admin'),
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','reviewer'),
 ('cccccccc-cccc-cccc-cccc-cccccccccccc','reviewer'),
 ('cccccccc-cccc-cccc-cccc-cccccccccccc','analyst');
-- Funding programme/round lifecycle: private by default, staff-reviewed, audited.
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
insert into public.funding_programmes(
 source_slug,programme_name,programme_owner,ecosystem,programme_type,official_programme_url,
 evidence_excerpt,source_checked_at
) values (
 'ethereum-foundation-esp','Ethereum Ecosystem Support','Ethereum Foundation','Ethereum','ecosystem_support',
 'https://esp.ethereum.foundation/','Official programme landing page checked for fixture.',now()
);
insert into public.funding_opportunity_rounds(
 programme_id,round_name,official_round_url,status
) select id,'Fixture round','https://esp.ethereum.foundation/','unverified'
  from public.funding_programmes where source_slug='ethereum-foundation-esp';
do $funding_gate$
begin
  begin
    update public.funding_programmes set publication_status='published'
    where source_slug='ethereum-foundation-esp';
    raise exception 'Unverified funding programme unexpectedly passed publication gate';
  exception when check_violation then null;
  end;
end
$funding_gate$;
update public.funding_programmes set
 verification_status='verified',terms_review_status='approved',display_rights_status='approved',
 terms_review_evidence_url='https://esp.ethereum.foundation/terms',
 terms_review_notes='Fixture confirms official programme terms were reviewed.',
 display_rights_evidence_url='https://esp.ethereum.foundation/legal',
 display_rights_notes='Fixture confirms permitted display and redistribution rights.',
 reviewed_by='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',reviewed_at=now(),
 publication_status='published'
where source_slug='ethereum-foundation-esp';
update public.funding_opportunity_rounds set
 official_application_url='https://esp.ethereum.foundation/applicants',
 status='open',verification_status='verified',source_checked_at=now(),
 reviewed_by='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',reviewed_at=now(),
 publication_status='published'
where programme_id=(select id from public.funding_programmes where source_slug='ethereum-foundation-esp');
do $funding_audit$
declare n integer;
begin
 select count(*) into n from public.funding_opportunity_review_events;
 if n < 3 then raise exception 'Funding review audit events missing: %',n; end if;
end
$funding_audit$;
reset role;

set role anon;
do $funding_publication$
declare n integer;
begin
 select count(*) into n from public.funding_programmes;
 if n <> 1 then raise exception 'Expected one published funding programme, found %',n; end if;
 select count(*) into n from public.funding_opportunity_rounds;
 if n <> 1 then raise exception 'Expected one published funding round, found %',n; end if;
end
$funding_publication$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
do $funding_reviewer$
declare affected integer;
begin
  update public.funding_programmes set programme_name='Reviewer tamper'
  where source_slug='ethereum-foundation-esp';
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'Reviewer unexpectedly edited a funding programme';
  end if;
end
$funding_reviewer$;
reset role;

insert into public.projects(id,name,slug,confidence_level) values
 ('70000000-0000-0000-0000-000000000001','Workspace project','workspace-project','verified');
insert into public.tokens(id,name,symbol) values
 ('80000000-0000-0000-0000-000000000001','Workspace token','WST');

insert into public.evidence(id,project_id,source_id,claim,evidence_type,verification_status,analyst_notes)
values ('71000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000001',
 '72000000-0000-0000-0000-000000000001','Evidence claim','official_statement','unverified','private analyst notes');
insert into public.research_reports(id,project_id,title,slug,summary,content,research_type,analyst_name,publication_status)
values ('73000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000001',
 'Internal report','internal-report','Summary','Full confidential research content','project_profile','Analyst','draft');
insert into public.campaigns(id,project_id,campaign_name,campaign_type,description,participation_url,status,confidence_level)
values ('74000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000001',
 'Test campaign','testnet','Internal campaign','https://official.example/campaign','unverified','unverified');

-- Reviewer-only: editorial fields succeed, protected fields fail, and timestamps
-- are database-stamped rather than accepted from browser input.
set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
update public.evidence set verification_status='verified', verified_at='2000-01-01'::timestamptz
where id='71000000-0000-0000-0000-000000000001';
do $reviewer_guard$
declare n integer; stamped timestamptz;
begin
  select count(*), max(verified_at) into n,stamped from public.evidence
  where id='71000000-0000-0000-0000-000000000001' and verification_status='verified';
  if n <> 1 or stamped is null or stamped < now()-interval '1 minute' then
    raise exception 'Reviewer evidence decision was not saved with a server timestamp';
  end if;
  begin
    update public.evidence set claim='tampered claim'
    where id='71000000-0000-0000-0000-000000000001';
    raise exception 'Reviewer unexpectedly changed protected evidence claim';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.evidence set source_id='72000000-0000-0000-0000-000000000099'
    where id='71000000-0000-0000-0000-000000000001';
    raise exception 'Reviewer unexpectedly changed evidence source identity';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.evidence set analyst_notes='tampered private notes'
    where id='71000000-0000-0000-0000-000000000001';
    raise exception 'Reviewer unexpectedly changed analyst notes';
  exception when insufficient_privilege then null;
  end;
end
$reviewer_guard$;
update public.research_reports set publication_status='published', published_at='2000-01-01'::timestamptz
where id='73000000-0000-0000-0000-000000000001';
do $report_guard$
declare n integer; stamped timestamptz;
begin
  select count(*), max(published_at) into n,stamped from public.research_reports
  where id='73000000-0000-0000-0000-000000000001' and publication_status='published';
  if n <> 1 or stamped is null or stamped < now()-interval '1 minute' then
    raise exception 'Reviewer report publication was not saved with a server timestamp';
  end if;
  begin
    update public.research_reports set content='tampered research content'
    where id='73000000-0000-0000-0000-000000000001';
    raise exception 'Reviewer unexpectedly changed report content';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.research_reports set title='Tampered title'
    where id='73000000-0000-0000-0000-000000000001';
    raise exception 'Reviewer unexpectedly changed report identity';
  exception when insufficient_privilege then null;
  end;
end
$report_guard$;
update public.campaigns set confidence_level='verified'
where id='74000000-0000-0000-0000-000000000001';
do $campaign_guard$
begin
  begin
    update public.campaigns set participation_url='https://attacker.example/'
    where id='74000000-0000-0000-0000-000000000001';
    raise exception 'Reviewer unexpectedly changed campaign source URL';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.campaigns set project_id='70000000-0000-0000-0000-000000000099'
    where id='74000000-0000-0000-0000-000000000001';
    raise exception 'Reviewer unexpectedly changed campaign ownership';
  exception when insufficient_privilege then null;
  end;
end
$campaign_guard$;
reset role;

-- A reviewer who also holds analyst privileges follows analyst precedence.
set role authenticated;
select set_config('request.jwt.claim.sub','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
update public.evidence set claim='analyst-authorized edit'
where id='71000000-0000-0000-0000-000000000001';
reset role;
do $multi_role_assert$
begin
  if (select claim from public.evidence where id='71000000-0000-0000-0000-000000000001')
     <> 'analyst-authorized edit' then
    raise exception 'Reviewer+analyst precedence did not preserve analyst write access';
  end if;
end
$multi_role_assert$;

-- Trusted service-role ingestion is not subject to the reviewer-only UI guard.
set role service_role;
update public.evidence set claim='service-role trusted write'
where id='71000000-0000-0000-0000-000000000001';
reset role;
do $service_role_guard$
begin
  if (select claim from public.evidence where id='71000000-0000-0000-0000-000000000001')
     <> 'service-role trusted write' then
    raise exception 'Service-role update was blocked by reviewer field guard';
  end if;
end
$service_role_guard$;


set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
do $$
declare roles text[];
begin
  roles := public.nexora_my_roles();
  if not ('admin'=any(roles)) then raise exception 'Admin role introspection failed'; end if;
end $$;
insert into public.watchlists(user_id,project_id)
 values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','70000000-0000-0000-0000-000000000001');
insert into public.alert_rules(user_id,event_type,filters)
 values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','price_threshold','{"token_id":"80000000-0000-0000-0000-000000000001","threshold_usd":1,"direction":"above"}');
reset role;

-- A second authenticated user must not see the first user's workspace.
set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
do $$
declare n integer;
begin
  select count(*) into n from public.watchlists;
  if n <> 0 then raise exception 'Cross-user watchlist visibility detected'; end if;
  select count(*) into n from public.alert_rules;
  if n <> 0 then raise exception 'Cross-user alert-rule visibility detected'; end if;
end $$;
reset role;

-- Service role may create notifications; only the owner may read and mark them read.
set role service_role;
insert into public.alert_notifications(user_id,alert_rule_id,event_key,title,message)
select 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id,'fixture-event','Fixture notification','Test message'
from public.alert_rules where user_id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
do $$
declare n integer;
begin
  select count(*) into n from public.alert_notifications;
  if n <> 1 then raise exception 'Notification owner cannot read own notification'; end if;
end $$;
update public.alert_notifications set read_at=now();
reset role;

-- Exercise country-scoped provider verification. Client-supplied checked_at is ignored.
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
insert into public.provider_directory(slug,name,category,official_url,summary)
 values ('fixture-provider','Fixture Provider','Wallet','https://fixture.example/','Test fixture');
insert into public.provider_evidence(provider_id,evidence_type,evidence_outcome,country_code,source_url,source_title,checked_at,checked_by)
select id, evidence_type, 'supports','IN','https://fixture.example/evidence','Fixture evidence', '2000-01-01'::timestamptz,
 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid
from public.provider_directory cross join (values
 ('official_homepage'),('fees'),('supported_networks'),('regional_availability'),('custody_model')
) e(evidence_type) where slug='fixture-provider';
update public.provider_directory set
 verification_status='verified',verification_scope_country='IN',
 last_reviewed_at=now(),reviewed_by='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
where slug='fixture-provider';
update public.provider_directory set published=true where slug='fixture-provider';
reset role;

do $$
declare n integer;
begin
  select count(*) into n from public.provider_evidence e
  join public.provider_directory p on p.id=e.provider_id
  where p.slug='fixture-provider'
    and e.checked_at >= now()-interval '1 minute';
  if n <> 5 then raise exception 'Evidence timestamps were not stamped by database trigger'; end if;
end $$;

set role anon;
do $$
declare n integer;
begin
  select count(*) into n from public.provider_directory where slug='fixture-provider';
  if n <> 1 then raise exception 'Fresh published verified provider is not publicly visible'; end if;
end $$;
reset role;

do $$
begin
  begin
    insert into public.provider_directory(slug,name,category,official_url,published)
    values ('invalid-publish','Invalid Publish','Wallet','https://invalid.example/',true);
    raise exception 'Database allowed an unverified provider to be published';
  exception when check_violation then
    null;
  end;
end $$;


-- Reviewers can inspect provider records but cannot create or edit them.
set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
do $reviewer$
begin
  begin
    insert into public.provider_directory(slug,name,category,official_url)
    values ('reviewer-write-denied','Reviewer Write Denied','Wallet','https://reviewer.example/');
    raise exception 'Reviewer unexpectedly inserted provider record';
  exception when insufficient_privilege then
    null;
  end;
end $reviewer$;
reset role;

do $nexora_index_assert$
declare n integer;
begin
  select count(*) into n
  from pg_indexes
  where schemaname='public'
    and indexname in (
      'funding_investors_investor_id_idx',
      'narratives_parent_narrative_id_idx',
      'project_ecosystems_ecosystem_id_idx',
      'project_founders_founder_id_idx',
      'project_metrics_snapshots_provider_id_idx',
      'project_metrics_snapshots_token_id_idx',
      'project_updates_source_id_idx',
      'token_unlocks_source_id_idx'
    );
  if n <> 8 then
    raise exception 'Expected eight foreign-key support indexes, found %', n;
  end if;
end $nexora_index_assert$;

-- Prove that new objects created by the application migration owner do not
-- inherit client privileges after the default-ACL hardening.
create table public.nexora_acl_probe_table(id bigint);
create sequence public.nexora_acl_probe_sequence;
create function public.nexora_acl_probe_function()
returns integer language sql immutable as 'select 1';
do $default_acl_probe$
begin
  if has_table_privilege('anon','public.nexora_acl_probe_table','select')
     or has_table_privilege('authenticated','public.nexora_acl_probe_table','select')
     or has_table_privilege('anon','public.nexora_acl_probe_table','insert')
     or has_table_privilege('authenticated','public.nexora_acl_probe_table','insert') then
    raise exception 'New postgres-owned public table inherited client privileges';
  end if;
  if has_sequence_privilege('anon','public.nexora_acl_probe_sequence','usage')
     or has_sequence_privilege('authenticated','public.nexora_acl_probe_sequence','usage') then
    raise exception 'New postgres-owned public sequence inherited client privileges';
  end if;
  if has_function_privilege('anon','public.nexora_acl_probe_function()','execute')
     or has_function_privilege('authenticated','public.nexora_acl_probe_function()','execute') then
    raise exception 'New postgres-owned public function inherited client EXECUTE';
  end if;
end
$default_acl_probe$;
drop function public.nexora_acl_probe_function();
drop sequence public.nexora_acl_probe_sequence;
drop table public.nexora_acl_probe_table;

select 'NEXORA SQL migration rehearsal passed' as result;
