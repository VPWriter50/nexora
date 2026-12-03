-- NEXORA: first-stage public client ACL boundary
-- Status: REVIEW / LOCAL REHEARSAL REQUIRED. DO NOT RUN IN PRODUCTION YET.
-- Project: vbsfwjrezueougnjbtfe | PostgreSQL 17
--
-- Scope:
--   * 23 existing public base tables only (preflight rejects drift).
--   * Remove anon/authenticated table-level privileges.
--   * Regrant anon SELECT on the exact columns used by main:index.html.
--   * Preserve all four existing anon SELECT RLS policies.
--   * Preserve service_role table grants and all data.
--   * Revoke client execution of public.rls_auto_enable().
--   * Narrow schema-specific defaults owned by postgres only.
--   * Revoke global default PUBLIC EXECUTE for future postgres-created functions.
--   * supabase_admin defaults are platform-reserved and remain an explicit residual risk.
--
-- Not included:
--   * No FORCE RLS, policy changes, schema changes, table/view creation,
--     service_role current table grants, cron/Vault/function deployment,
--     global default PUBLIC EXECUTE change, or data mutation.
--
-- Run only after a fresh backup and successful rehearsal on the isolated
-- disposable local database. Execute as the trusted database owner.

BEGIN;

DO $preflight$
DECLARE
  v_tables integer;
  v_other_relations integer;
  v_rls_tables integer;
  v_policies integer;
  v_functions integer;
  v_trigger boolean;
  v_expected_policies text[] := ARRAY[
    'Public can read ecosystem metrics',
    'Public can read ecosystems',
    'Public can read token market snapshots',
    'Public can read tokens'
  ]::text[];
  v_actual_policies text[];
  v_expected text[] := ARRAY[
    'campaigns','data_providers','ecosystem_metrics_snapshots','ecosystems',
    'evidence','founders','funding_investors','funding_rounds',
    'ingestion_records','ingestion_runs','investors','narratives',
    'project_ecosystems','project_founders','project_metrics_snapshots',
    'project_narratives','project_updates','projects','research_reports',
    'research_sources','token_market_snapshots','token_unlocks','tokens'
  ]::text[];
  v_actual text[];
BEGIN
  SELECT count(*) INTO v_tables
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r';

  SELECT array_agg(c.relname::text ORDER BY c.relname) INTO v_actual
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r';

  SELECT count(*) INTO v_other_relations
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind IN ('v','m','f','p');

  SELECT count(*) INTO v_rls_tables
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity;

  SELECT count(*) INTO v_policies
  FROM pg_policies WHERE schemaname='public';

  SELECT count(*) INTO v_functions
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname='rls_auto_enable'
    AND pg_get_function_identity_arguments(p.oid)='';

  SELECT EXISTS (
    SELECT 1 FROM pg_event_trigger
    WHERE evtname='ensure_rls' AND evtenabled <> 'D'
  ) INTO v_trigger;

  SELECT array_agg(policyname::text ORDER BY policyname) INTO v_actual_policies
  FROM pg_policies WHERE schemaname='public';

  IF v_tables <> 23 OR v_actual IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'ABORT: public base-table inventory differs from reviewed 23-table baseline';
  END IF;
  IF v_other_relations <> 0 THEN
    RAISE EXCEPTION 'ABORT: unreviewed public views/materialized views/foreign/partitioned relations exist';
  END IF;
  IF v_rls_tables <> 23 THEN
    RAISE EXCEPTION 'ABORT: RLS is not enabled on all 23 public base tables';
  END IF;
  IF v_policies <> 4 OR v_actual_policies IS DISTINCT FROM v_expected_policies THEN
    RAISE EXCEPTION 'ABORT: public policy inventory differs from reviewed baseline';
  END IF;
  IF NOT pg_has_role(current_user, 'postgres', 'MEMBER') THEN
    RAISE EXCEPTION 'ABORT: execution role cannot alter default privileges for postgres';
  END IF;
  IF v_functions <> 1 OR NOT v_trigger THEN
    RAISE EXCEPTION 'ABORT: expected rls_auto_enable function or enabled ensure_rls trigger not found';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_attribute a
    JOIN pg_class c ON c.oid=a.attrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND a.attnum>0 AND NOT a.attisdropped
      AND a.attacl IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'ABORT: explicit column ACLs exist; reconcile before applying';
  END IF;
END
$preflight$;

-- Remove all direct table-level rights from browser roles across the
-- reviewed public schema. This does not touch service_role or object owners.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Public browser contract: exact columns currently selected by main:index.html.
GRANT SELECT (id, name, category, gecko_id, token_symbol)
  ON TABLE public.ecosystems TO anon;

GRANT SELECT (ecosystem_id, metric_name, metric_value, metric_unit, observed_at)
  ON TABLE public.ecosystem_metrics_snapshots TO anon;

GRANT SELECT (
  id, name, symbol, blockchain, listing_status, coingecko_id,
  circulating_supply, official_reported_circulating_supply,
  adjusted_circulating_supply, adjusted_supply_status,
  supply_methodology, supply_observed_at
) ON TABLE public.tokens TO anon;

GRANT SELECT (
  token_id, price_usd, market_cap_usd, volume_24h_usd,
  price_change_24h_percent, circulating_supply, total_supply,
  max_supply, observed_at
) ON TABLE public.token_market_snapshots TO anon;

-- No public sequences exist in the reviewed baseline; revoke future defaults.
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- This SECURITY DEFINER helper is for the DDL event trigger, not an RPC.
-- Keep its owner/body/search_path/security mode and the event trigger unchanged.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable()
  FROM PUBLIC, anon, authenticated, service_role;

-- Revoke PostgreSQL's implicit global PUBLIC EXECUTE default for functions
-- created by postgres. This is global across schemas. Existing function ACLs
-- are not changed. Explicit per-schema defaults (for example storage) remain.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Narrow future object defaults in public for objects created by postgres.
-- Supabase documents supabase_admin defaults as platform-reserved and not
-- changeable by the project postgres role. Do not attempt role-membership,
-- ownership, or SET ROLE workarounds. Objects created by supabase_admin may
-- therefore retain platform-configured API-role defaults.
-- Service-role receives no automatic privileges on newly created objects;
-- explicitly grant per-object only when a reviewed server dependency needs it.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated, service_role;


-- Postflight: abort the transaction if the expected client boundary is not met.
DO $postflight$
DECLARE
  v_policy_count integer;
  v_rls_count integer;
BEGIN
  SELECT count(*) INTO v_policy_count
  FROM pg_policies WHERE schemaname='public';

  SELECT count(*) INTO v_rls_count
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity;

  IF v_policy_count <> 4 OR v_rls_count <> 23 THEN
    RAISE EXCEPTION 'ABORT: policy/RLS inventory changed unexpectedly';
  END IF;

  IF has_table_privilege('anon','public.projects','SELECT')
     OR has_table_privilege('authenticated','public.projects','SELECT')
     OR has_table_privilege('anon','public.data_providers','INSERT')
     OR has_table_privilege('authenticated','public.tokens','UPDATE') THEN
    RAISE EXCEPTION 'ABORT: browser role retains an unexpected table-level privilege';
  END IF;

  IF NOT has_column_privilege('anon','public.ecosystems','id','SELECT')
     OR NOT has_column_privilege('anon','public.tokens','adjusted_supply_status','SELECT')
     OR NOT has_column_privilege('anon','public.token_market_snapshots','price_usd','SELECT')
     OR has_column_privilege('anon','public.tokens','contract_address','SELECT')
     OR has_column_privilege('anon','public.ecosystem_metrics_snapshots','raw_payload','SELECT')
     OR has_column_privilege('anon','public.token_market_snapshots','raw_payload','SELECT') THEN
    RAISE EXCEPTION 'ABORT: public column allowlist postcondition failed';
  END IF;

  IF has_any_column_privilege('authenticated','public.tokens','SELECT')
     OR has_any_column_privilege('authenticated','public.ecosystems','SELECT')
     OR has_any_column_privilege('authenticated','public.token_market_snapshots','SELECT')
     OR has_any_column_privilege('authenticated','public.ecosystem_metrics_snapshots','SELECT') THEN
    RAISE EXCEPTION 'ABORT: authenticated retains unexpected column-level SELECT';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_default_acl d
    CROSS JOIN LATERAL aclexplode(d.defaclacl) a
    WHERE d.defaclrole = 'postgres'::regrole
      AND d.defaclnamespace = 0
      AND d.defaclobjtype = 'f'
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'ABORT: global PUBLIC EXECUTE remains in postgres function defaults';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_default_acl d
    CROSS JOIN LATERAL aclexplode(d.defaclacl) a
    WHERE d.defaclrole = 'postgres'::regrole
      AND d.defaclnamespace = 'public'::regnamespace
      AND d.defaclobjtype = 'f'
      AND a.grantee IN ('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole)
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'ABORT: client role remains in postgres public function defaults';
  END IF;

  IF has_function_privilege('anon','public.rls_auto_enable()','EXECUTE')
     OR has_function_privilege('authenticated','public.rls_auto_enable()','EXECUTE')
     OR has_function_privilege('service_role','public.rls_auto_enable()','EXECUTE') THEN
    RAISE EXCEPTION 'ABORT: client/server API role can still execute the event-trigger helper';
  END IF;
END
$postflight$;

COMMIT;

-- -------------------------------------------------------------------------
-- ROLLBACK — DO NOT RUN UNLESS THE FORWARD MIGRATION MUST BE REVERTED.
-- Run this block as a separate transaction after confirming the same
-- reviewed baseline and after stopping any concurrent ACL changes.
-- -------------------------------------------------------------------------
-- BEGIN;
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO anon, authenticated;
-- GRANT EXECUTE ON FUNCTION public.rls_auto_enable()
--   TO PUBLIC, anon, authenticated, service_role;
--
-- ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
--   GRANT ALL PRIVILEGES ON TABLES TO anon, authenticated, service_role;
-- ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
--   GRANT SELECT, UPDATE, USAGE ON SEQUENCES TO anon, authenticated, service_role;
-- ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
--   GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role, postgres;
-- ALTER DEFAULT PRIVILEGES FOR ROLE postgres
--   GRANT EXECUTE ON FUNCTIONS TO PUBLIC;
--
-- COMMIT;
--
-- Note: the original database had no public sequences, so the rollback's
-- sequence grants restore future defaults, not existing sequence objects.
-- The original implicit default PUBLIC EXECUTE behavior for newly created
-- functions is restored explicitly by the global rollback grant above. The platform-reserved
-- supabase_admin defaults are also unchanged and remain a documented residual.
