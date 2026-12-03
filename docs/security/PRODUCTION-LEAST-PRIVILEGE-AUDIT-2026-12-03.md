# NEXORA production least-privilege audit

Date: 3 December 2026  
Project: `vbsfwjrezueougnjbtfe`  
Scope: read-only PostgreSQL privilege, RLS, policy, ownership, and default-privilege review.

## Executive finding

All 23 existing public tables have explicit ACL entries granting all eight PostgreSQL 17 table privileges to each of `anon`, `authenticated`, and `service_role`:

- SELECT
- INSERT
- UPDATE
- DELETE
- TRUNCATE
- REFERENCES
- TRIGGER
- MAINTAIN

The grants are not grantable onward. Tables are owned by `postgres`. RLS is enabled on all 23 tables and FORCE RLS is not enabled on any. Only four permissive anonymous SELECT policies exist: `ecosystems`, `ecosystem_metrics_snapshots`, `tokens`, and `token_market_snapshots`. Each policy is `TO anon USING (true)`. The other 19 tables have no policies; authenticated has no table policies.

This distinction matters: SQL grants and RLS policies are separate gates. The broad grants alone do not create row access where RLS denies it. However, TRUNCATE is not governed by row-level security, and broad grants for schema/maintenance operations are unnecessary for browser-facing roles. Do not interpret the ACLs as proof that all rows are currently readable through the REST API.

## Existing table ACLs

A fresh `aclexplode` audit confirms the eight privileges above are explicitly granted on all 23 public base tables to each client role and service_role. No grant option is set. The same pattern appears for the full set of 23 tables.

The 23 tables are:

`campaigns`, `data_providers`, `ecosystem_metrics_snapshots`, `ecosystems`, `evidence`, `founders`, `funding_investors`, `funding_rounds`, `ingestion_records`, `ingestion_runs`, `investors`, `narratives`, `project_ecosystems`, `project_founders`, `project_metrics_snapshots`, `project_narratives`, `project_updates`, `projects`, `research_reports`, `research_sources`, `token_market_snapshots`, `token_unlocks`, `tokens`.

## RLS and policies

- RLS enabled: 23/23.
- FORCE RLS: 0/23.
- Policies: 4 total, all permissive SELECT policies for role `anon`.
- Tables with public anonymous read policy: `ecosystems`, `ecosystem_metrics_snapshots`, `tokens`, `token_market_snapshots`.
- The other 19 tables have no policies.
- No production policy, RLS, or ACL was changed during this audit.

## Default privileges

Schema-specific default ACLs exist for both object-creating roles, `postgres` and `supabase_admin`.

For future tables created by either role, defaults grant all eight table privileges to `anon`, `authenticated`, `service_role`, and `postgres`. For future sequences, SELECT/UPDATE/USAGE are granted to those roles. For future functions, EXECUTE is granted to those roles.

No global default ACL entries were returned by the audit query. The schema-specific defaults are sufficient to reproduce the broad client grants for future objects created in `public`; fixing only current table ACLs would therefore be incomplete.

## Role membership context

The `authenticator` role has SET membership in `anon`, `authenticated`, and `service_role`, with inheritance disabled. This is the expected role-switching pattern for API requests. The three application roles are not members of one another.

`postgres` is granted membership in the application roles, and `supabase_realtime_admin` also has SET membership in them. Do not change platform role membership as part of an application ACL cleanup.

## Risk interpretation

1. The broad grants are a serious least-privilege configuration defect even though RLS currently denies many row operations.
2. TRUNCATE is not subject to RLS. A role with TRUNCATE privilege can truncate a table without row-policy filtering if it can reach a SQL execution path that invokes it.
3. MAINTAIN, TRIGGER, and REFERENCES are not appropriate for ordinary browser roles.
4. INSERT/UPDATE/DELETE grants on tables with no applicable policies are currently constrained by RLS, but are unnecessary and create avoidable risk if policies are later added.
5. The four anonymous SELECT policies intentionally expose all rows of their respective tables, subject to column/table grants. Their suitability and column exposure must be reviewed before treating them as public data products.
6. `projects` currently has no anon SELECT policy, despite frontend reads noted in the application compatibility audit. Do not solve that by broadly granting or adding a blanket policy; use an explicit reviewed public read model.
7. Existing and future default privileges must both be corrected. Revokes from the wrong grantor or owner will not remove privileges granted by another owner role.

## Recommended remediation design — not executed

Do not run a blanket `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated` without a dependency inventory and staged replacement plan.

Recommended sequence:

1. Freeze and inventory the actual public browser contract: explicitly approved public datasets and columns only.
2. Create or define narrow public read models (prefer explicit-column views in a non-exposed/private schema with carefully reviewed grants, or explicit published tables) for those datasets.
3. Keep raw operational/research/funding/ingestion tables inaccessible to `anon` and ordinary `authenticated` users unless a table-specific requirement is demonstrated.
4. Keep `service_role` server-side and grant only the operational privileges needed by deployed ingestion functions.
5. Revoke unnecessary current table privileges from `anon` and `authenticated`; retain only SELECT on explicitly approved public read models.
6. Correct default privileges separately for both `postgres` and `supabase_admin`, after verifying object ownership and intended future access. Ensure no PUBLIC EXECUTE exposure is accidentally reintroduced by global defaults.
7. Add user-owned workspace policies only after Auth ownership semantics are implemented; ordinary `authenticated` must not become a proxy for staff.
8. Test browser reads, writes, RPC access, Edge Functions, scheduled ingestion, and RLS behavior with anon, authenticated, and service_role identities before and after the change.
9. Keep a complete rollback script and verified backup before any production ACL/policy migration.

## Authorization negative-path test status

The deployed Edge Function source contains a handler guard that accepts only a decoded `role === "service_role"` claim, while the Edge gateway continues to enforce `verify_jwt=true`. The service-role path was successfully exercised against both deployed functions.

A separate live request using a valid anon JWT was not completed. The test attempt was blocked before transmission, so do not mark the negative-path request as verified. The code path is present and reviewable, but runtime negative-path proof remains outstanding.

## Change log

This document records a read-only audit. No production grants, default privileges, policies, RLS flags, role memberships, table data, Vault secrets, cron jobs, or deployed functions were changed during this audit.
