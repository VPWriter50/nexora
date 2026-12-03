# NEXORA release gate and operator checklist

**Status as of 3 December 2026:** feature branch only; draft PR; not approved for production. Latest verified head: `fa4f01eeaf9d402db6ea3447940e12ea2f4ba0cf`; CI run [#1061](https://github.com/VPWriter50/nexora/actions/runs/47033939022) is validating the latest verifier and SQL-guard changes.

This checklist distinguishes work that can be completed in GitHub/CI from actions that require a production backup, an authorized operator, provider permission or explicit founder approval. A green disposable-fixture CI run is necessary but is not production compatibility evidence.

## 1. Current verified delivery state

- [x] Feature work isolated on `build/nexora-production-foundation`.
- [x] Draft pull request #1 remains open and unmerged.
- [x] Node/browser smoke suite passes on the current branch head.
- [x] Deno Edge Function type-check passes.
- [x] GitHub repository discovery parser rejects malformed/mismatched identities, forks, archived repositories and malformed/future timestamps; unknown engagement counts remain unknown, with fixture coverage.
- [x] GitHub Actions #1066 and #1067 passed smoke tests, Deno type-checking and the eight-migration disposable PostgreSQL migration rehearsal, including symlink-safe export verification and service-role write compatibility with reviewer field guards.
- [x] Proposed SQL migration chain rehearses twice against a disposable PostgreSQL 17 Supabase-compatible fixture.
- [x] Fixture assertions cover RLS, least-privilege grants, publication gates, user-owned workspace isolation, notification ownership, provider evidence controls, reviewer field-level denials, multi-role precedence and performance indexes.
- [x] Exchange comparison enforces canonical symbol uniqueness, same quote currency, positive finite prices, 15-minute freshness, future-time tolerance and a two-minute default inter-venue timestamp skew.
- [x] Staff comparison view reports actual observation skew and explicitly warns that displayed spreads are not executable arbitrage.
- [x] New market-data adapters remain disabled by default.
- [x] No production SQL, Edge Function deployment, secret, scheduled job or production Pages configuration was changed during this branch work.
- [x] Added `docs/PRODUCTION-READ-ONLY-AUDIT.sql` to capture live table/RLS/grant/policy/function/trigger/sequence/default-privilege metadata without exposing scheduled command text or secret values.
- [x] Added a primary-source funding catalogue for Ethereum Foundation, Solana Foundation, Arbitrum Foundation, Uniswap Foundation and Stellar Community Fund, with explicit verification, status and redistribution safeguards.
- [x] Added a local Free-plan export manifest verifier for the expected roles/schema/data SQL files; regression tests cover valid, missing, empty and symlinked artifacts. It records file sizes and SHA-256 hashes without recording the local export path; it does not parse SQL or prove restore success.
- [x] Reviewer field-guard regression coverage now verifies trusted `service_role` writes remain functional; Supabase Admin global default-function ACL limitations are explicitly documented.

## 2. Required before production SQL

### Backup and restore evidence
- [ ] Owner runs the documented Free-plan Supabase CLI logical export (roles, schema and data) from the live project; this is a manual export, not Supabase-managed backup/PITR.
- [ ] Record export timestamp, project reference, PostgreSQL version, CLI version, export method, file sizes and SHA-256 checksums.
- [ ] Inventory separately any required Auth users, Storage object bytes, extension-created schemas, Edge Function deployments, secrets, cron settings and other project configuration excluded from the default CLI database dump.
- [ ] Run `docs/PRODUCTION-READ-ONLY-AUDIT.sql` before and after rehearsal; save results securely and redact any internal identifiers before sharing.
- [ ] Verify all export files are non-empty, command exit codes succeeded, and the SQL exports are readable; run `node scripts/verify-manual-export.mjs "$BACKUP_DIR"` to produce a local SHA-256 manifest.
- [ ] Reconcile the absent `supabase_migrations.schema_migrations` table with the current live schema and define a safe migration-history baseline; do not replay DDL that already exists.
- [ ] Restore it into an isolated disposable project/database, never over the live project.
- [ ] Record extensions, roles, grants, policies, constraints, indexes, event triggers, functions and scheduled-job metadata present in the restore.
- [ ] Rehearse all eight proposed migrations in documented order on the restored copy.
- [ ] Run the migration chain a second time and verify idempotency.
- [ ] Compare row counts, constraints, RLS state, policies, grants, event triggers and critical query behavior before/after.
- [ ] Test a newly created disposable public table to confirm the RLS event trigger remains functional.
- [ ] Test public, authenticated user, reviewer, analyst, admin and service-role access using separate identities.
- [ ] Save the rehearsal logs and a written rollback/recovery procedure.

**Important:** Supabase Free does not include managed automatic database backups or point-in-time recovery. The no-cost manual CLI logical export workflow is documented in `docs/BACKUP-RESTORE-RUNBOOK.md`. It does not create a complete project backup and excludes managed Auth/Storage schemas and other project resources. The current CI fixture is synthetic; it does not contain live schema/data and cannot replace a restore rehearsal. The connected Supabase actions do not provide a safe owner-authenticated export; do not use a destructive project restore as a substitute.

### Security review
- [ ] Review the two live `SECURITY DEFINER` advisor findings for `public.rls_auto_enable()`.
- [ ] Confirm revoking API EXECUTE rights does not disable the `ensure_rls` event trigger.
- [ ] Confirm `anon` and `authenticated` retain only the intended public SELECT grants.
- [ ] Confirm server-side service-role access remains sufficient for existing scheduled ingestion.
- [ ] Confirm no browser bundle, static asset, log or commit contains a service-role/provider secret.
- [ ] Validate JWT role checks against the exact deployed scheduled-job credential before deploying guarded function versions.
- [ ] Review every RLS policy for direct and indirect access, including relationship tables and RPC functions.

## 3. Required before enabling a data provider

For each source independently:
- [ ] Read current official API terms, licence and acceptable-use policy.
- [ ] Confirm commercial use, caching, derived data, public display, attribution and redistribution scope in writing where terms are ambiguous.
- [ ] Record API quota, rate limits, attribution wording, data retention restrictions and contact/escalation details.
- [ ] Keep adapter disabled until approval is documented.
- [ ] Verify parser fixtures, malformed payload handling, retry/backoff, response-size limits and provider outage behavior.
- [ ] Validate source timestamps, units, identity mapping, duplicate handling and provenance.
- [ ] Confirm public UI does not imply a provider endorses NEXORA or that data is complete.
- [ ] For exchange tickers, keep venue-specific observations separate and do not market indicative spreads as arbitrage.

A successful unauthenticated API call or a free quota is not evidence of commercial display or redistribution permission.

## 4. Required preview acceptance

- [ ] Deploy the feature branch to an isolated Cloudflare Pages preview project, not the existing production Pages project.
- [ ] Confirm build output/root directory and all static module paths.
- [ ] Configure only the Supabase publishable key in browser-facing configuration.
- [ ] Configure exact Auth redirect URLs for the preview origin.
- [ ] Test magic-link sign-in, sign-out, expired session and unauthorized-role behavior.
- [ ] Test public dashboard reads, stale/empty/error states and mobile/desktop layouts.
- [ ] Test analyst/admin/reviewer permissions separately.
- [ ] Test create, update, review, reject, duplicate and publish workflows against the restored isolated database.
- [ ] Reload in a fresh browser session and verify persisted state and audit history.
- [ ] Inspect browser network requests and console for secrets, unexpected writes and failed requests.
- [ ] Record screenshots, test identities/roles (not credentials), build SHA and acceptance results.

## 5. Production promotion sequence

Production promotion is a separate founder-approved operation. Approval for branch development does not authorize merging or production changes.

1. Complete Sections 2–4 and attach evidence to PR #1.
2. Conduct manual code and SQL review; resolve all blocking findings.
3. Obtain explicit approval to apply the reviewed SQL migration chain to production.
4. Apply one controlled migration batch with a tested recovery path and verify each postcondition.
5. Obtain separate explicit approval to deploy each Edge Function/version and configure any new schedules.
6. Obtain separate explicit approval to change Cloudflare production branch/settings or merge the PR.
7. Run post-deployment smoke checks, role tests, provider health checks and a rollback decision review.
8. Enable each licensed provider adapter individually, only after its permission record is approved.

## 6. Rollback and incident controls

- Never use a destructive restore against the live project as an exploratory test.
- Preserve the pre-change backup and migration logs.
- Prefer additive migrations; do not drop tables, columns, indexes or existing jobs as an incidental cleanup.
- If an access regression occurs, disable the affected preview/feature or revert the specific deployment; do not broaden grants as a quick fix.
- If ingestion creates malformed or duplicate observations, disable the relevant feature flag and retain run IDs/raw evidence for diagnosis.
- Record incident time, affected source/feature, build SHA, database migration state and recovery action.

## 7. Current release decision

**NO-GO for production promotion.** Branch development and disposable CI validation are passing, but owner-run manual export, isolated restore rehearsal, real authenticated preview acceptance, security sign-off and provider permission checks remain unverified. Production changes require separate explicit approval after those gates pass.

## 8. Latest live Supabase audit evidence (read-only, 3 December 2026)

A read-only catalog query and Supabase advisors were checked against project `vbsfwjrezueougnjbtfe` on 3 December 2026. No database objects, grants, policies, functions, schedules or secrets were changed by this audit.

| Check | Observed result | Release implication |
|---|---:|---|
| PostgreSQL version | 17.12 | Match this major version during restore rehearsal |
| Public tables | 23 | Current public schema inventory |
| Tables with RLS enabled | 23 / 23 | RLS is enabled everywhere in the public table inventory |
| Public RLS policies | 4 | Only four explicit public read policies currently exist |
| RLS-enabled tables without policies | 19 | These currently deny API-role row access; confirm intended behavior after migration |
| Public SECURITY DEFINER functions | 1 | `public.rls_auto_enable()` |
| SECURITY DEFINER advisor findings | 2 | The same function is executable by both `anon` and `authenticated`; revoke API execution only after restored-copy rehearsal |
| Tables with client-role grants | 23 / 23 for both `anon` and `authenticated` | The detailed live privilege query found all seven table privileges on every public table for both client roles; this is a high-priority least-privilege gap |
| Enabled PostgreSQL event triggers | 7 | Preserve and explicitly test the `ensure_rls` event trigger |
| Unindexed foreign keys | 8 | Additive indexes are proposed; validate plans and write overhead on restored copy |
| Unused-index advisor findings | 9 | No indexes were dropped; advisor usage counters are not enough to justify removal |

### Interpretation and immediate priority

- RLS being enabled does not by itself make broad table grants harmless; the policies determine row access, while grants determine which operations can reach RLS evaluation. The current 19 no-policy tables are not evidence of intended staff access.
- The current live database still has broad client-role table grants. The proposed `security-hardening.sql` is intended to narrow these to the four existing public read surfaces before the staff/public role policies are installed. It remains un-applied.
- The SECURITY DEFINER finding is the event-trigger helper `public.rls_auto_enable()`. The proposed migration revokes its Data API EXECUTE privileges but preserves the event trigger. Verify event-trigger execution on a restored copy before any live change.
- A follow-up live `information_schema.role_table_grants` query on 3 December returned the same broad matrix for both `anon` and `authenticated`: each of the 23 public tables has `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES` and `TRIGGER` grants (138 write-related grant rows per role, plus SELECT). This is more severe than the earlier conservative 23/23 flag and should be treated as a priority least-privilege remediation item. RLS remains enabled on all 23 tables and only four public RLS policies were present in the earlier catalog snapshot; grants alone do not prove that rows are currently exposed, because RLS still governs row access. Nevertheless, remove unnecessary client grants through a reviewed migration after an isolated restore rehearsal; do not make ad-hoc production changes.
- The live advisor also reports eight unindexed foreign keys and nine unused indexes. Keep the proposed FK indexes for rehearsal; do not drop unused indexes without workload evidence.
- These results are a point-in-time catalog/advisor snapshot, not a penetration test, backup verification, authenticated role test or production security certification.

## 9. Reviewer field-level authorization hardening

The initial static review found that reviewer UPDATE RLS policies were row-scoped and did not enforce the intended editorial-only column boundary. The proposed migration has since been hardened on the feature branch:

- A BEFORE UPDATE trigger now rejects reviewer-only changes to protected columns on `evidence`, `research_reports` and `campaigns`.
- Reviewer-only updates are restricted to `evidence.verification_status`, `research_reports.publication_status` and `campaigns.confidence_level`.
- Evidence verification and report publication timestamps are set by the database when the corresponding editorial status changes; browser-supplied timestamps are ignored.
- Users with `admin` or `analyst` in addition to `reviewer` retain the elevated analyst/admin update path. This precedence is explicitly tested.
- Disposable PostgreSQL CI now exercises allowed reviewer decisions and rejects changes to evidence claims/source IDs/analyst notes, report content/title, and campaign participation URLs/project association.

**Verification:** the migration rehearsal, idempotency pass, behavioral SQL assertions, dashboard smoke checks and Edge Function type-check all passed on branch head `6c7a3cb5a29a18dac532926bb6026b43f5455854` (run [47012906945](https://github.com/VPWriter50/nexora/actions/runs/47012906945)).

**Still required before production:** rehearse against a fresh restored copy of the live schema, test actual authenticated Supabase identities and confirm any additional sensitive columns added to the live schema are included in the protected-field boundary. The trigger is a branch proposal only and has not been applied to production.


## 10. Live-schema compatibility check — 3 December 2026

A further read-only inspection queried `information_schema.columns` for the three tables protected by the proposed reviewer guard. The live schema currently exposes:

- `evidence`: `id`, `project_id`, `source_id`, `claim`, `evidence_type`, `verification_status`, `confidence_score`, `analyst_notes`, `verified_at`, `created_at`.
- `research_reports`: `id`, `project_id`, `title`, `slug`, `summary`, `content`, `research_type`, `analyst_name`, `publication_status`, `published_at`, `created_at`.
- `campaigns`: `id`, `project_id`, `campaign_name`, `campaign_type`, `description`, `start_date`, `end_date`, `participation_url`, `reward_details`, `eligibility_details`, `status`, `confidence_level`, `created_at`.

The proposed trigger compares the complete OLD and NEW row JSON after excluding only the explicitly allowed editorial fields (and database-managed audit timestamps). This means every other current and future column is protected by default for reviewer-only identities. The live table columns match the disposable fixture fields used by the current trigger regression tests.

This check did **not** install the trigger, change any grant, or execute an UPDATE against production. It confirms schema compatibility only; it is not authenticated identity testing or a restored-backup rehearsal.

### Preview acceptance status

- The prior branch preview deployment is documented as successful in CI run [46930051031](https://github.com/VPWriter50/nexora/actions/runs/46930051031).
- The latest branch CI run [47012906945](https://github.com/VPWriter50/nexora/actions/runs/47012906945) validates static browser smoke tests, SQL rehearsal and Edge Function type-checking; it does not deploy or perform browser-based authenticated acceptance.
- Direct HTTP verification of the preview origin could not be completed in this environment because external DNS resolution was unavailable. Therefore the preview is not marked as freshly reachable or accepted.
- Real magic-link login, role-separated CRUD/review tests, persisted audit history, and mobile/desktop browser checks remain open.

### Backup capability confirmation

The connected Supabase operations available for this project expose metadata, SQL execution, migration, function and project management operations, but no supported non-destructive complete database export/download plus isolated restore workflow. No export or restore is claimed. The older 27 November archive is not treated as a fresh current backup.


### 11. Expanded client-grant regression coverage — 3 December 2026

The disposable migration assertions now check the *entire* client-role grant boundary after all eight proposed migrations have run:

- `anon` must have no write-related table grants.
- Neither `anon` nor `authenticated` may retain `TRUNCATE`, `REFERENCES` or `TRIGGER` table grants.
- Authenticated `INSERT` / `UPDATE` / `DELETE` grants are allowlisted to the 18 staff research tables, the two owner-scoped workspace tables (`watchlists`, `alert_rules`), the three staff provider-review tables (`provider_directory`, `provider_evidence`, `provider_review_events`) and the notification inbox (`alert_notifications`, with only its `read_at` column intended for authenticated updates); any additional public table grant fails CI.
- The explicit workspace and staff grants remain covered by the existing behavior and RLS-isolation assertions.

This is fixture-level regression protection for the intended post-migration state. It does not alter or remediate the live database, and it does not replace the required restore rehearsal.
