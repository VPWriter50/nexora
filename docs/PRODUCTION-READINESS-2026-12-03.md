# NEXORA production readiness and security release gate

**Snapshot:** 3 December 2026  
**Repository:** `VPWriter50/nexora`  
**Branch:** `build/nexora-production-foundation`  
**PR:** [#1 — production foundation](https://github.com/VPWriter50/nexora/pull/1)

## Current verified state

- The production Supabase project was inspected using read-only SQL. No production migration or permission change was made.
- 23 public tables were found; RLS is enabled on all 23.
- Direct grants currently give both `anon` and `authenticated` all seven table privileges (SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER) on all 23 public tables.
- The live public schema currently contains `public.rls_auto_enable()`, a SECURITY DEFINER function executable by both client roles.
- Client roles have `USAGE` but not `CREATE` on the exposed `public` schema. This is a useful existing boundary; the migration assertions and postflight report now explicitly preserve/check it.
- Read-only owner inventory found all 23 public tables and the single public function owned by `postgres`. Existing default ACL entries were also found for both `postgres` and `supabase_admin`, granting broad table/sequence privileges to `anon` and `authenticated`, plus function EXECUTE to both roles.
- The `ensure_rls` event trigger remains enabled. Other Supabase-managed event triggers were also observed enabled.
- The Supabase Security Advisor independently reports 19 public tables with RLS enabled but no policies, plus two warnings for the same `rls_auto_enable()` SECURITY DEFINER function (anonymous and authenticated execution). The no-policy findings are availability/access-control configuration gaps, not evidence that rows are publicly exposed.
- These grants are a least-privilege finding, not proof of row-level exposure: RLS remains enabled. Nevertheless, client grants should be reduced to the intended access model.
- Proposed security hardening revokes client table/sequence privileges, restores the explicitly intended public read surface, prevents future `postgres`- and `supabase_admin`-owned objects from receiving client grants, and revokes API execution from all existing public-schema functions. Later reviewed migrations explicitly grant the required staff/workspace capabilities and the authenticated `nexora_my_roles` RPC. Its global default `PUBLIC EXECUTE` revocation is deliberately scoped to `postgres` (the observed application object owner); `supabase_admin` receives schema-specific direct-client grant revocations only, avoiding a global change to Supabase-managed schemas. Application RPCs must remain owned/created by `postgres`; any future `supabase_admin`-owned function placed in `public` requires an explicit per-function EXECUTE review because PostgreSQL's global PUBLIC function default cannot be cancelled with a schema-only default revoke.
- The proposed SQL migration suite has been rehearsed in disposable PostgreSQL 17 CI, not against a restored production backup.

## Security remediation package

1. `supabase/proposed/security-hardening.sql` — least-privilege grants, public-read policy baseline, default privileges and public function execution revocation.
2. `supabase/proposed/research-access.sql` — explicit staff roles, publication policies and reviewer field boundaries.
3. `supabase/proposed/user-workspace.sql` — owner-scoped watchlists and alert rules.
4. `supabase/proposed/provider-intelligence.sql` and `supabase/proposed/funding-opportunities.sql` — staff-reviewed provider/funding data with private-by-default publication gates.
5. `tests/sql-migration-assertions.sql` — behavioural checks for RLS, client grants, public function execution, sequence privileges, publication and user isolation.
6. `supabase/proposed/security-postflight.sql` — read-only report for a separately approved restored/maintenance target.

## Mandatory release gates

- [ ] Owner obtains a fresh Free-plan manual logical export (roles, schema and data) using the documented Supabase CLI workflow; do not describe it as a complete project backup.
- [ ] Inventory separately any required Auth users, Storage object bytes, extension-created schemas and project-level resources excluded from the default CLI dump.
- [ ] Verify the three SQL files with `node scripts/verify-manual-export.mjs <export-directory>` and retain the manifest with the encrypted export.
- [ ] Restore the exported application database into an isolated PostgreSQL/Supabase-compatible environment.
- [ ] Run the full migration sequence and idempotency rehearsal against the restored copy.
- [ ] Run `supabase/proposed/security-postflight.sql` and reconcile every role/table/function/sequence grant with the intended application access model.
- [x] Inventory production object owners and default-privilege owners read-only: current public tables/function are owned by `postgres`; broad defaults exist for both `postgres` and `supabase_admin`.
- [ ] Rehearse the proposed default-privilege revocations for both owners on the isolated restore, confirming the migration runner can alter each owner's defaults.
- [ ] Test public dashboard reads, staff login, admin/analyst/reviewer workflows, owner-scoped workspace isolation and both ingestion functions.
- [ ] Review every enabled data provider's API terms, caching, attribution, display and redistribution rights.
- [ ] Obtain explicit approval for the specific production migration, permission changes, secrets/schedules (if any), deployment and PR merge.

## Do not infer readiness

A passing disposable PostgreSQL rehearsal is not a restore rehearsal against a fresh owner-run Free-plan logical export. RLS enabled on every table does not eliminate excessive client grants. Publicly reachable source pages do not establish commercial redistribution rights. A funding candidate is not a verified/open application round. The current PR must remain draft and unmerged until the release gates above are independently satisfied.

## Current boundary

No production SQL, grants, policies, functions, secrets, scheduled jobs or deployments were changed as part of this work. The PR remains open/draft/unmerged. No fresh owner-run manual logical export or isolated restore has been completed. Supabase Free does not provide managed automatic backups or point-in-time recovery; the documented manual CLI export is a database logical export and excludes managed Auth/Storage schemas and other project-level resources.


## Fresh project and migration-history check — 3 December 2026

- Project status: `ACTIVE_HEALTHY`; PostgreSQL 17.12; region `ap-south-1`.
- Existing `sync-coingecko-markets` and `sync-defillama-chains` Edge Functions remain active at version 3 with JWT verification enabled. No deployment or schedule mutation was performed.
- The Supabase migration-list operation returned no recorded migration entries even though the live schema contains its existing application tables and data. Treat this as an un-reconciled migration-history baseline, not as an empty database. Before production SQL, compare the complete live schema with the proposed migration chain and establish a safe baseline strategy that will not replay existing DDL.
- The latest issue scan still reports the two `rls_auto_enable()` client-execution warnings, 19 RLS-enabled tables without policies, eight unindexed foreign keys and nine unused-index observations. No production remediation was applied.
