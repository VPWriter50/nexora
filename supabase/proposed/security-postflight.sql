-- NEXORA production security postflight
-- READ ONLY. Run after a separately approved security migration on a restored
-- production backup or approved maintenance target. This file makes no changes.
\set ON_ERROR_STOP on

-- RLS coverage: public base/partitioned tables and whether RLS is enabled.
select count(*) as public_tables,
       count(*) filter (where c.relrowsecurity)::int as rls_enabled,
       count(*) filter (where not c.relrowsecurity)::int as rls_disabled
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p');

-- Direct table grants held by client roles. Review against the explicit
-- migration allowlists; this output is diagnostic, not a replacement for RLS.
select grantee, privilege_type, count(*)::int as object_count,
       array_agg(table_name order by table_name) as tables
from information_schema.role_table_grants
where table_schema='public'
  and grantee in ('anon','authenticated')
group by grantee, privilege_type
order by grantee, privilege_type;

-- Public-schema function execution rights. Expected public RPC:
-- authenticated -> public.nexora_my_roles(); anon -> none.
select p.oid::regprocedure::text as function_name,
       p.prosecdef as security_definer,
       has_function_privilege('anon',p.oid,'execute') as anon_execute,
       has_function_privilege('authenticated',p.oid,'execute') as authenticated_execute
from pg_proc p
join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public'
order by 1;

-- Exposed public schema: clients may use it for Data API resolution but
-- must not be able to create objects there.
select r.rolname as role_name,
       has_schema_privilege(r.rolname,'public','USAGE') as can_use_public,
       has_schema_privilege(r.rolname,'public','CREATE') as can_create_public
from pg_roles r
where r.rolname in ('anon','authenticated')
order by r.rolname;

-- Client sequence grants should be absent.
select c.relname as sequence_name,
       has_sequence_privilege('anon',c.oid,'USAGE') as anon_usage,
       has_sequence_privilege('anon',c.oid,'SELECT') as anon_select,
       has_sequence_privilege('anon',c.oid,'UPDATE') as anon_update,
       has_sequence_privilege('authenticated',c.oid,'USAGE') as authenticated_usage,
       has_sequence_privilege('authenticated',c.oid,'SELECT') as authenticated_select,
       has_sequence_privilege('authenticated',c.oid,'UPDATE') as authenticated_update
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='S'
order by c.relname;

-- Default privileges for both known public-object owners. Expected: no
-- anon/authenticated grants and no PUBLIC EXECUTE on future public functions.
select d.defaclrole::regrole::text as object_owner,
       coalesce(n.nspname,'<global>') as privilege_scope,
       d.defaclobjtype as object_type,
       grantee.rolname as grantee,
       a.privilege_type,
       a.is_grantable
from pg_default_acl d
left join pg_namespace n on n.oid=d.defaclnamespace
cross join lateral aclexplode(d.defaclacl) a
left join pg_roles grantee on grantee.oid=a.grantee
where (d.defaclnamespace=0 or n.nspname='public')
  and d.defaclrole in ('postgres'::regrole,'supabase_admin'::regrole)
  and (grantee.rolname in ('anon','authenticated') or a.grantee=0)
order by 1,2,3,4;

-- Confirm the RLS event trigger remains enabled. Do not drop it as part of
-- client-facing security hardening.
select evtname, evtenabled, evtevent
from pg_event_trigger
order by evtname;
