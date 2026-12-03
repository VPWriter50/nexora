# NEXORA live database inventory — 2 December 2026

> Read-only metadata snapshot captured from the connected Supabase project. This is an operational inventory, **not a database backup** and cannot restore the project.

- Project ref: `vbsfwjrezueougnjbtfe`
- Captured: 2026-12-02 16:41 UTC (database timestamp)
- Scope: `public` schema metadata, table row estimates returned by Supabase, Data API grants, policies, and PostgreSQL event triggers.
- No DDL, DML, grants, functions, cron jobs, or production settings were changed during capture.

## Schema summary

| Measure | Observed |
|---|---:|
| Public tables | 23 |
| Public columns | 233 |
| Constraints | 129 |
| Indexes | 56 |
| RLS-enabled public tables | 23 / 23 |
| Public RLS policies | 4 |
| Public ordinary triggers | 0 |
| Public functions | 1 |
| PostgreSQL event triggers | 7 |
| Supabase migration-history entries | 0 returned |

The `ensure_rls` event trigger is enabled and invokes `public.rls_auto_enable()`. The function is SECURITY DEFINER. Preserve and explicitly test this behavior when changing grants or applying migrations.

## Table inventory

The row values below are the counts returned by the Supabase table-inspection API at capture time. Treat them as inspection counts, not a separately verified transactional export.

| Public table | Rows | RLS |
|---|---:|---|
| ecosystems | 427 | enabled |
| projects | 3 | enabled |
| project_ecosystems | 1 | enabled |
| founders | 2 | enabled |
| project_founders | 2 | enabled |
| investors | 12 | enabled |
| funding_rounds | 4 | enabled |
| funding_investors | 6 | enabled |
| campaigns | 0 | enabled |
| tokens | 103 | enabled |
| research_sources | 23 | enabled |
| evidence | 38 | enabled |
| project_updates | 3 | enabled |
| research_reports | 0 | enabled |
| data_providers | 4 | enabled |
| ingestion_runs | 16 | enabled |
| ingestion_records | 0 | enabled |
| project_metrics_snapshots | 0 | enabled |
| narratives | 0 | enabled |
| project_narratives | 0 | enabled |
| token_unlocks | 2 | enabled |
| ecosystem_metrics_snapshots | 3,408 | enabled |
| token_market_snapshots | 900 | enabled |

## Confirmed access-control findings

- The live schema currently has four anonymous SELECT policies: `ecosystems`, `ecosystem_metrics_snapshots`, `tokens`, and `token_market_snapshots`.
- Both `anon` and `authenticated` have table-level grant rows for all 23 public tables.
- Each role has 161 privilege rows in `information_schema.role_table_grants`, corresponding to seven table privileges per table: SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, and TRIGGER.
- This is a least-privilege gap even though RLS is enabled. The proposed security migration is not applied.
- No production migration is recorded by the Supabase migration-list tool at capture time. Confirm this against the project's deployment history before treating it as authoritative migration provenance.

## Supabase advisor scan (2 December 2026)

- Security advisor: two warnings report that `public.rls_auto_enable()` is SECURITY DEFINER and still executable by `anon` and `authenticated`. The proposed `security-hardening.sql` revokes those API execution rights while preserving the PostgreSQL event trigger; this has not been applied.
- Security advisor: 19 tables have RLS enabled but no policies. This is expected for internal tables before the proposed staff/public access policies are applied, but must be reviewed against the final policy inventory.
- Performance advisor: eight foreign keys lack supporting indexes. The branch now includes `supabase/proposed/performance-indexes.sql`, an additive migration for those columns, plus fixture assertions.
- Performance advisor: nine indexes are reported unused. No indexes were dropped; the database is small and some tables have little activity, so usage counters alone are insufficient evidence for removal.
- Health advisor: no findings were returned at capture time.

## Recovery and release implications

1. This inventory does not include table data, sequence state, auth users, storage objects, Vault secrets, cron definitions, project settings, or a complete roles/grants restore script.
2. Do not treat this Markdown file, schema metadata, or the 27 November archive as a current restorable backup.
3. Before production SQL changes, obtain a fresh database export, restore it into an isolated PostgreSQL 17/Supabase-compatible environment, rehearse all six proposed migrations in dependency order, and compare schema, grants, RLS policies, event triggers, and representative row visibility.
4. Keep production migrations, Edge Function deployments, Cloudflare production changes, and PR merge as separately approved actions.

## Proposed migration chain under review

1. `supabase/proposed/security-hardening.sql`
2. `supabase/proposed/research-access.sql`
3. `supabase/proposed/user-workspace.sql`
4. `supabase/proposed/intelligence-ingestion.sql`
5. `supabase/proposed/alert-notifications.sql`
6. `supabase/proposed/provider-intelligence.sql`
7. `supabase/proposed/performance-indexes.sql`

CI currently rehearses this chain twice against a disposable PostgreSQL 17 fixture. That is useful regression coverage, but not a substitute for restoring the current production database.
