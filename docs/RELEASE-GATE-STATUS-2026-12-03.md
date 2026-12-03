# NEXORA release-gate status — 3 December 2026

## Current code validation

- Feature branch: `build/nexora-production-foundation`
- Verified branch/PR head at last check: `f0a594e40d8ef545829da924a02b13f8b67a3ffc`
- PR: [#1 — NEXORA foundation](https://github.com/VPWriter50/nexora/pull/1) (open, draft, unmerged)
- Latest verified CI run on that head: [run #1050](https://github.com/VPWriter50/nexora/actions/runs/47025932949)
  - `dashboard-smoke`: passed (Node smoke suite and Deno Edge Function type-checks).
  - `sql-migration-rehearsal`: passed (disposable PostgreSQL 17/Supabase-compatible fixture, proposed migration chain, idempotency rerun, and security/RLS/publication assertions).
- Both jobs passed on the latest run: `dashboard-smoke` (Node smoke suite and Deno Edge Function type-checks) and `sql-migration-rehearsal` (all eight proposed migrations, idempotency rerun, and security/RLS/publication assertions against a disposable PostgreSQL 17/Supabase-compatible fixture).

This CI fixture is synthetic. It is not a backup of the live project, does not contain production data, and does not prove that a restore from a production archive succeeds.

## Supabase Free-plan backup boundary and no-cost route

Supabase Free does not include Supabase-managed automatic daily backups or point-in-time recovery. The release process does **not** require upgrading solely to make a manual export.

Supabase explicitly recommends that Free-tier projects regularly export their data using the Supabase CLI `db dump` command and keep off-site copies. The documented CLI workflow exports roles, schema and data as separate SQL files. Its default dumps exclude Supabase-managed schemas such as `auth`, `storage`, and extension-created schemas; Storage object bytes and project-level settings are separate concerns. Therefore this is a manual logical database export, not a complete Supabase project backup.

See:
- [Supabase database backups](https://supabase.com/docs/guides/platform/backups)
- [Supabase backup/restore using CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [NEXORA manual export and restore runbook](BACKUP-RESTORE-RUNBOOK.md)

## Live database findings (read-only)

The latest Supabase issue scan completed for security, performance and health checks and returned two security warnings:

1. `public.rls_auto_enable()` is a SECURITY DEFINER function executable by `anon`.
2. The same function is executable by `authenticated`.

The earlier live read-only privilege audit also found broad table privileges for `anon` and `authenticated` across the 23 public tables. RLS is enabled on all 23, but that does not make the broad grants a good least-privilege posture. The proposed security-hardening migration addresses these findings; it has not been applied.

## Release gates still open

- [ ] Owner runs the manual Free-plan CLI export (roles, schema and data) and verifies non-empty files, command exit codes, sizes and SHA-256 checksums.
- [ ] Inventory and separately handle any required Auth users, Storage object files, extension state and project-level configuration omitted from the CLI export.
- [ ] Restore the exported application database into an isolated, disposable PostgreSQL/Supabase-compatible target and record the restore evidence.
- [ ] Rehearse the proposed migration chain against that restored copy, then inspect schema, grants, RLS, policies, functions, triggers, sequences and row counts.
- [ ] Complete source-by-source terms, attribution, commercial-use and redistribution review before enabling optional providers.
- [ ] Run authenticated browser testing with dedicated user, reviewer, analyst and admin test accounts in a non-production preview.
- [ ] Review and explicitly approve the production SQL/security remediation separately.
- [ ] Review and explicitly approve any Edge Function and Cloudflare deployment separately.

## Safety boundary

No production SQL or grants, production secrets, scheduled jobs, Edge Functions, Cloudflare production settings, or `main` branch files were changed as part of this release-gate update. No owner-run export or isolated restore is claimed.

Do not merge PR #1, apply proposed migrations, deploy functions, or promote the preview until the release gates above are satisfied and the owner has separately approved the relevant production actions.

## Tooling limitation

The connected Supabase actions expose SQL execution and project restore, but no safe full-project export operation. The restore action is destructive and is not an alternative to creating and validating an export. The owner-run CLI route is the documented no-cost option for Free projects; credentials must remain local and must never be placed in source control or chat.


## Fresh read-only Supabase health check — 3 December 2026

A further read-only check confirms the NEXORA project is `ACTIVE_HEALTHY` on PostgreSQL 17.12 in `ap-south-1`. The two existing scheduled Edge Functions, `sync-coingecko-markets` and `sync-defillama-chains`, remain active at version 3 with JWT verification enabled. No new function was deployed and no schedule was changed.

The latest issue scan still reports two security warnings for `public.rls_auto_enable()` being executable by `anon` and `authenticated`, 19 RLS-enabled public tables without policies, eight unindexed foreign keys and nine unused-index observations. The no-policy findings do not themselves prove public row exposure; the proposed migration remains unapplied. The unused-index findings were not acted on.

The Supabase migration-list operation returned no recorded migration entries. This does not mean the live schema is empty: the project has its existing public tables and data. Before any production rollout, reconcile the live schema against the repository's proposed migration baseline and determine how migration history will be established without replaying already-existing DDL.
