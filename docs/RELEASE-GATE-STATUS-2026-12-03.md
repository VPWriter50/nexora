# NEXORA release-gate status — 3 December 2026

## Current code validation

- Feature branch: `build/nexora-production-foundation`
- Verified branch/PR head: `f7376f97bee047025d6be6d0b542b80035a21ff7`
- PR: [#1 — NEXORA foundation](https://github.com/VPWriter50/nexora/pull/1) (open, draft, unmerged)
- Latest full CI run: [run #1024](https://github.com/VPWriter50/nexora/actions/runs/47023680045)
  - `dashboard-smoke`: passed (Node smoke suite and Deno Edge Function type-checks).
  - `sql-migration-rehearsal`: passed (disposable PostgreSQL 17/Supabase-compatible fixture, proposed migration chain, idempotency rerun, and security/RLS/publication assertions).

This CI fixture is synthetic. It is not a backup of the live project, does not contain production data, and does not prove that a restore from a production archive succeeds.

## Live database findings (read-only)

The latest Supabase issue scan completed for security, performance and health checks and returned two security warnings:

1. `public.rls_auto_enable()` is a SECURITY DEFINER function executable by `anon`.
2. The same function is executable by `authenticated`.

The earlier live read-only privilege audit also found broad table privileges for `anon` and `authenticated` across the 23 public tables. RLS is enabled on all 23, but that does not make the broad grants a good least-privilege posture. The proposed security-hardening migration addresses these findings; it has not been applied.

## Release gates still open

- [ ] Create a fresh full production database backup/archive using an owner-authorized export path.
- [ ] Validate the archive and checksum.
- [ ] Restore the archive into an isolated, disposable PostgreSQL/Supabase-compatible environment and record the restore evidence.
- [ ] Rehearse the proposed migration chain against that restored production backup, then inspect schema, grants, RLS, policies, functions, triggers, sequences and row counts.
- [ ] Complete source-by-source terms, attribution, commercial-use and redistribution review before enabling optional providers.
- [ ] Run authenticated browser testing with dedicated user, reviewer, analyst and admin test accounts in a non-production preview.
- [ ] Review and explicitly approve the production SQL/security remediation separately.
- [ ] Review and explicitly approve any Edge Function and Cloudflare deployment separately.

## Safety boundary

No production SQL or grants, production secrets, scheduled jobs, Edge Functions, Cloudflare production settings, or `main` branch files were changed as part of this release-gate update. No production backup or isolated restore is claimed.

Do not merge PR #1, apply proposed migrations, deploy functions, or promote the preview until the release gates above are satisfied and the owner has separately approved the relevant production actions.

## Available tooling limitation

The connected Supabase actions expose SQL execution and project restore, but no safe full-project backup/export action. The restore action is destructive and is not an alternative to creating and validating a backup. The owner must run the documented export/restore procedure through an authorized database client or provider-supported backup workflow; credentials must never be placed in source control or chat.
