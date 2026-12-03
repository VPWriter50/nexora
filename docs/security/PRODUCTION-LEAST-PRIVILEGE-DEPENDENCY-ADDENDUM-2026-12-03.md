# NEXORA production privilege remediation — dependency addendum

**Date:** 3 December 2026  
**Project:** `vbsfwjrezueougnjbtfe`  
**Branch:** `security/remediation-public-data-boundary`  
**Status:** Read-only preflight addendum. No production SQL has been applied.

## Confirmed deployed service dependencies

The production Edge Function inventory contains exactly two ACTIVE functions, both version 5 with `verify_jwt=true`:

| Function | Direct table operations found in deployed source |
|---|---|
| `sync-coingecko-markets` | `data_providers` SELECT; `ingestion_runs` INSERT/SELECT/UPDATE; `tokens` SELECT/UPSERT/SELECT; `token_market_snapshots` INSERT |
| `sync-defillama-chains` | `data_providers` SELECT; `ingestion_runs` INSERT/SELECT/UPDATE; `ecosystems` UPSERT/SELECT; `ecosystem_metrics_snapshots` INSERT |

The only active cron jobs are:
- `nexora-defillama-daily` at `0 0 * * *` UTC, invoking `sync-defillama-chains`.
- `nexora-coingecko-daily` at `15 0 * * *` UTC, invoking `sync-coingecko-markets`.

Both use the existing Vault-backed scheduler credential. No secret value is included in this report. Their schedules and commands are to remain unchanged.

This identifies six public tables required by the two currently deployed ingestion functions:
`data_providers`, `ingestion_runs`, `tokens`, `token_market_snapshots`, `ecosystems`, and `ecosystem_metrics_snapshots`.

The narrowest service-role table privileges indicated by the source are:
- `data_providers`: SELECT
- `ingestion_runs`: SELECT, INSERT, UPDATE
- `tokens`: SELECT, INSERT, UPDATE
- `token_market_snapshots`: INSERT
- `ecosystems`: SELECT, INSERT, UPDATE
- `ecosystem_metrics_snapshots`: INSERT

This is a code-derived minimum for these two functions, not yet a production-ready grant list. Before narrowing `service_role`, check any dashboard/admin/manual operational workflows, RPCs, and future scheduled tasks. Do not remove its current privileges until that dependency review and local rehearsal are complete.

## Function ACL observation

The exposed schemas currently contain:
- `public.rls_auto_enable()`: SECURITY DEFINER, owned by `postgres`, fixed `search_path=pg_catalog`; effective EXECUTE currently reaches PUBLIC, anon, authenticated, service_role.
- `graphql_public.graphql(text,text,jsonb,jsonb)`: not SECURITY DEFINER; its client EXECUTE grants support the exposed GraphQL endpoint and are not to be changed as part of this remediation without a separate GraphQL usage review.

The event-trigger function is not intended as a client-callable RPC. Proposed ACL change: remove EXECUTE from PUBLIC, anon, authenticated, and service_role for `public.rls_auto_enable()`, leaving ownership intact. Verify the event trigger still invokes it for all three configured DDL tags in the hosted environment or an equivalent controlled test before rollout. Do not change the function body, owner, SECURITY DEFINER property, search_path, or event trigger definition in this ACL-only step.

## Default ACL observations and caution

The current schema-specific `public` defaults for both `postgres` and `supabase_admin` grant:
- Future tables: all eight PostgreSQL 17 table privileges to anon, authenticated, and service_role.
- Future sequences: SELECT, UPDATE, USAGE to those roles.
- Future functions: EXECUTE to anon, authenticated, service_role, and postgres.

The displayed schema-specific defaults do not establish the complete effective default ACL by themselves. Global defaults and implicit PUBLIC EXECUTE must be evaluated for both owners. A schema-scoped REVOKE does not cancel a global default privilege. The final migration must include exact global and schema-specific default ACL preconditions and postconditions, and must not indiscriminately alter Supabase platform-owned defaults outside the `public` object-creation scope.

## First-stage client access target

For the existing public API, the currently approved anonymous datasets are:
- `ecosystems`
- `ecosystem_metrics_snapshots`
- `tokens`
- `token_market_snapshots`

Keep only SELECT for anon on those datasets; revoke all direct anon privileges on the other 19 public tables. Remove all direct authenticated privileges from all 23 public tables until a dedicated signed-in access model exists. Keep all four existing policies unchanged in this first ACL-only stage. Do not add broad policies to the shared authenticated role.

The four anon-readable base tables expose every column to anon, not a column allowlist. A dedicated public read model is still required if any column must be withheld. Frontend use of `projects` and absent `market_sentiment_snapshots` remains a compatibility issue and must be fixed or deliberately disabled before ACL rollout.

## Production status and remaining gates

- Production functions: ACTIVE version 5, JWT verification enabled.
- Existing cron schedules: unchanged.
- Production database ACLs, policies, defaults, function ACLs and schema: unchanged.
- Before production migration: inspect all application route dependencies and the exact exposed API schema; resolve broken homepage queries; inspect global default ACLs; prepare a complete pre/post inventory and rollback; rehearse in the isolated local environment.
- This addendum is evidence and design only. The owner’s permission to continue the work does not substitute for review of the final exact SQL and rollback plan before a live ACL change.
