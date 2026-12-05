-- NEXORA: narrowly scoped Data API grant remediation proposal
-- Date: 2026-12-05
-- STATUS: PREPARED ONLY. NOT EXECUTED.
--
-- Grants only:
--   anon: SELECT on public.ecosystems and public.tokens
--   authenticated: SELECT on the ten catalogue base tables listed below
--
-- No RLS policies, schema, data, views, functions, triggers, Auth settings,
-- secrets, provider ingestion, or deployment are changed.
-- No privileges are granted to PUBLIC or service_role.
--
-- Review and explicitly approve before running as a database owner/admin role.

BEGIN;

-- PRE-FLIGHT: abort if expected relations, RLS, policies, or view security
-- options no longer match the read-only audit.
DO $preflight$
DECLARE
  item record;
  relation_oid oid;
BEGIN
  FOR item IN
    SELECT * FROM (VALUES
      ('ecosystems', 'anon'),
      ('tokens', 'anon'),
      ('projects', 'authenticated'),
      ('project_ecosystems', 'authenticated'),
      ('ecosystems', 'authenticated'),
      ('evidence', 'authenticated'),
      ('research_sources', 'authenticated'),
      ('funding_rounds', 'authenticated'),
      ('funding_investors', 'authenticated'),
      ('investors', 'authenticated'),
      ('project_founders', 'authenticated'),
      ('founders', 'authenticated')
    ) AS expected(table_name, role_name)
  LOOP
    SELECT c.oid INTO relation_oid
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = item.table_name
      AND c.relkind = 'r'
      AND c.relrowsecurity;

    IF relation_oid IS NULL THEN
      RAISE EXCEPTION
        'Preflight failed: public.% missing, not a table, or RLS disabled',
        item.table_name;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_policies p
      WHERE p.schemaname = 'public'
        AND p.tablename = item.table_name
        AND p.cmd IN ('SELECT', 'ALL')
        AND item.role_name::name = ANY (p.roles)
    ) THEN
      RAISE EXCEPTION
        'Preflight failed: no SELECT/ALL RLS policy for role % on public.%',
        item.role_name, item.table_name;
    END IF;
  END LOOP;

  IF (
    SELECT count(*)
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'v'
      AND c.relname IN (
        'v_research_project_catalog',
        'v_research_project_evidence',
        'v_research_project_funding',
        'v_research_project_founders'
      )
      AND c.reloptions @> ARRAY['security_invoker=true']
  ) <> 4 THEN
    RAISE EXCEPTION
      'Preflight failed: all four research views must retain security_invoker=true';
  END IF;
END
$preflight$;

-- Public registry: only the two existing public-read tables.
GRANT SELECT ON TABLE public.ecosystems, public.tokens TO anon;

-- Authenticated research catalogue: exact base relations used by the four
-- existing security_invoker views. Existing RLS policies remain in force.
GRANT SELECT ON TABLE
  public.projects,
  public.project_ecosystems,
  public.ecosystems,
  public.evidence,
  public.research_sources,
  public.funding_rounds,
  public.funding_investors,
  public.investors,
  public.project_founders,
  public.founders
TO authenticated;

-- POST-FLIGHT: any failure raises an exception and rolls back this transaction.
DO $postflight$
DECLARE
  item record;
  relation_oid oid;
BEGIN
  FOR item IN
    SELECT * FROM (VALUES
      ('ecosystems', 'anon'),
      ('tokens', 'anon'),
      ('projects', 'authenticated'),
      ('project_ecosystems', 'authenticated'),
      ('ecosystems', 'authenticated'),
      ('evidence', 'authenticated'),
      ('research_sources', 'authenticated'),
      ('funding_rounds', 'authenticated'),
      ('funding_investors', 'authenticated'),
      ('investors', 'authenticated'),
      ('project_founders', 'authenticated'),
      ('founders', 'authenticated')
    ) AS expected(table_name, role_name)
  LOOP
    SELECT c.oid INTO relation_oid
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = item.table_name;

    IF NOT has_table_privilege(item.role_name, relation_oid, 'SELECT') THEN
      RAISE EXCEPTION
        'Postflight failed: role % lacks SELECT on public.%',
        item.role_name, item.table_name;
    END IF;
  END LOOP;

  IF NOT (
    has_table_privilege('authenticated', 'public.v_research_project_catalog', 'SELECT')
    AND has_table_privilege('authenticated', 'public.v_research_project_evidence', 'SELECT')
    AND has_table_privilege('authenticated', 'public.v_research_project_funding', 'SELECT')
    AND has_table_privilege('authenticated', 'public.v_research_project_founders', 'SELECT')
  ) THEN
    RAISE EXCEPTION 'Postflight failed: authenticated view SELECT grants incomplete';
  END IF;
END
$postflight$;

-- Expected: 12 rows, each has_select = true.
SELECT
  role_name,
  format('public.%I', table_name) AS object_name,
  has_table_privilege(
    role_name,
    format('public.%I', table_name),
    'SELECT'
  ) AS has_select
FROM (VALUES
  ('anon', 'ecosystems'),
  ('anon', 'tokens'),
  ('authenticated', 'projects'),
  ('authenticated', 'project_ecosystems'),
  ('authenticated', 'ecosystems'),
  ('authenticated', 'evidence'),
  ('authenticated', 'research_sources'),
  ('authenticated', 'funding_rounds'),
  ('authenticated', 'funding_investors'),
  ('authenticated', 'investors'),
  ('authenticated', 'project_founders'),
  ('authenticated', 'founders')
) AS expected(role_name, table_name)
ORDER BY role_name, table_name;

COMMIT;

-- MANUAL ROLLBACK: run separately only if you need to revoke these grants.
-- First verify the grants were introduced by this proposal and are not needed
-- by another approved consumer. GRANT/REVOKE ACLs may predate this proposal.
--
-- REVOKE SELECT ON TABLE public.ecosystems, public.tokens FROM anon;
--
-- REVOKE SELECT ON TABLE
--   public.projects,
--   public.project_ecosystems,
--   public.ecosystems,
--   public.evidence,
--   public.research_sources,
--   public.funding_rounds,
--   public.funding_investors,
--   public.investors,
--   public.project_founders,
--   public.founders
-- FROM authenticated;
