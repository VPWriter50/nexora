-- NEXORA production read-only audit
-- Safe for the Supabase SQL Editor: SELECT statements only.
-- Does not reveal cron command text, Vault secret values, API keys or credentials.
-- Run before and after any separately approved migration; save both result sets.

-- 1. Server and extension baseline.
select current_database() as database_name,
       current_user as executing_role,
       current_setting('server_version') as postgres_version,
       now() as audited_at;
select extname, extversion
from pg_extension
order by extname;

-- 2. Public tables, RLS and FORCE RLS state.
select n.nspname as schema_name, c.relname as table_name,
       c.relkind as relation_kind, c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as force_rls
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p','v','m','f')
order by c.relname;

-- 3. Effective table privileges for API and server roles.
select c.relname as table_name,
       r.rolname as role_name,
       has_table_privilege(r.rolname,c.oid,'select') as can_select,
       has_table_privilege(r.rolname,c.oid,'insert') as can_insert,
       has_table_privilege(r.rolname,c.oid,'update') as can_update,
       has_table_privilege(r.rolname,c.oid,'delete') as can_delete,
       has_table_privilege(r.rolname,c.oid,'truncate') as can_truncate,
       has_table_privilege(r.rolname,c.oid,'references') as can_reference,
       has_table_privilege(r.rolname,c.oid,'trigger') as can_trigger
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
cross join (values ('anon'),('authenticated'),('service_role')) as r(rolname)
where n.nspname='public' and c.relkind in ('r','p')
order by c.relname,r.rolname;

-- 4. RLS policies, including command, role, USING and WITH CHECK expressions.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public','nexora_private')
order by schemaname,tablename,policyname;

-- 5. Public/private functions and API execution grants (no function bodies).
select n.nspname as schema_name, p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       has_function_privilege('anon',p.oid,'execute') as anon_can_execute,
       has_function_privilege('authenticated',p.oid,'execute') as authenticated_can_execute,
       has_function_privilege('service_role',p.oid,'execute') as service_role_can_execute
from pg_proc p
join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','nexora_private')
order by n.nspname,p.proname,arguments;

-- 6. Event triggers and ordinary triggers (names/events only; no trigger function bodies).
select evtname, evtevent, evtenabled, evtfoid::regprocedure as handler
from pg_event_trigger
order by evtname;
select n.nspname as schema_name,t.relname as table_name,tr.tgname as trigger_name,
       tr.tgenabled as enabled_state, tr.tgisinternal as is_internal
from pg_trigger tr
join pg_class t on t.oid=tr.tgrelid
join pg_namespace n on n.oid=t.relnamespace
where not tr.tgisinternal and n.nspname in ('public','nexora_private')
order by n.nspname,t.relname,tr.tgname;

-- 7. Sequences and effective sequence privileges.
select c.relname as sequence_name,
       has_sequence_privilege('anon',c.oid,'usage') as anon_usage,
       has_sequence_privilege('anon',c.oid,'select') as anon_select,
       has_sequence_privilege('anon',c.oid,'update') as anon_update,
       has_sequence_privilege('authenticated',c.oid,'usage') as authenticated_usage,
       has_sequence_privilege('authenticated',c.oid,'select') as authenticated_select,
       has_sequence_privilege('authenticated',c.oid,'update') as authenticated_update,
       has_sequence_privilege('service_role',c.oid,'usage') as service_role_usage
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='S'
order by c.relname;

-- 8. Default privileges (ACL only; no secrets).
select owner_role.rolname as owner_role,
       schema_ns.nspname as schema_name,
       d.defaclobjtype as object_type,
       coalesce(d.defaclacl::text,'(owner defaults)') as default_acl
from pg_default_acl d
join pg_roles owner_role on owner_role.oid=d.defaclrole
left join pg_namespace schema_ns on schema_ns.oid=d.defaclnamespace
where schema_ns.nspname in ('public','nexora_private')
order by owner_role.rolname,schema_ns.nspname,d.defaclobjtype;

-- 9. Scheduled job metadata only. Deliberately omit cron.command, which may
-- contain bearer tokens or other credentials. An empty result is valid when
-- pg_cron is not installed or the caller cannot read its catalog.
select to_regclass('cron.job') as cron_catalog_available;
-- If cron.job is present, run this optional metadata-only query separately:
-- select jobid, schedule, jobname, active from cron.job order by jobid;
-- Never select cron.command; it may contain credentials.
--
-- 10. Vault metadata only. Never select decrypted secrets or secret values.
select to_regclass('vault.secrets') as vault_catalog_available;
-- If vault.secrets is present and access is authorized, run separately:
-- select id, name, description, created_at, updated_at
-- from vault.secrets order by name;
--
-- 11. Migration history availability.
select to_regclass('supabase_migrations.schema_migrations') as migration_history_available;
-- If migration history is present, run separately:
-- select version, name from supabase_migrations.schema_migrations order by version;

-- Review notes:
-- * A missing catalog/permission error for optional cron, vault or migration
--   metadata should be recorded, not worked around by broadening privileges.
-- * This is a read-only inventory, not a complete security certification.
-- * Do not paste cron command text, Vault values, JWTs or service-role keys into
--   issues, PR comments, chat, screenshots or logs.
