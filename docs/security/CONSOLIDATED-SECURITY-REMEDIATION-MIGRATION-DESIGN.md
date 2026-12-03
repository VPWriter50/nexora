# NEXORA consolidated security-remediation migration design

**Status:** Design only — not executable SQL  
**Date:** 2026-12-03  
**Project:** `vbsfwjrezueougnjbtfe` (PostgreSQL 17.12)  
**Branch:** `security/remediation-public-data-boundary`  
**Production impact:** None. No SQL, DDL, DML, ACL, policy, function, trigger, secret, or deployment changes were made.

## 1. Purpose and release rule

This document consolidates the live production inventory and the nine existing proposed SQL files into one ordered remediation programme. It is not a migration file and must not be pasted into the Supabase SQL Editor.

**Release rule:** No production change until (a) the actual application and Edge Function database access paths are mapped, (b) the target public API model is chosen, (c) a fresh isolated restore can be tested with real Supabase Auth identities, (d) all SQL is generated from the verified live schema, and (e) the owner explicitly approves a production change window.

## 2. Facts the design is based on

The read-only production audit on 2026-12-03 found:

- PostgreSQL 17.12; 23 base tables in `public`.
- RLS enabled on all 23; no table has FORCE ROW LEVEL SECURITY.
- Four permissive anonymous SELECT policies, on `ecosystems`, `ecosystem_metrics_snapshots`, `tokens`, and `token_market_snapshots`.
- Nineteen RLS-enabled tables have no policies.
- `anon` and `authenticated` have SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES and TRIGGER privileges on all 23 tables.
- No explicit per-column ACLs; table-level SELECT implies column SELECT.
- No views, no user-created table triggers, no public sequences, no `nexora_private` schema.
- `public.rls_auto_enable()` is SECURITY DEFINER, owned by `postgres`, fixed to `pg_catalog` search_path and attached to the enabled `ensure_rls` event trigger. It has effective EXECUTE for anon/authenticated.
- Default ACL entries exist for both `postgres` and `supabase_admin`. Client role defaults are broad for tables/sequences/functions. The exact global-vs-schema-specific origin must be kept distinct when writing the final ACL migration.
- Supabase migration history query returned no recorded migrations.
- The project has two live Edge Functions (`sync-defillama-chains`, `sync-coingecko-markets`) with JWT verification enabled. Their deployed source differs from the GitHub branch source.
- No real Auth users/identities were available in the earlier local restore; role testing there cannot validate the staff model.

The four existing public datasets are currently directly queried from base tables. This is a compatibility constraint until application code is inspected.

## 3. Mandatory architectural decision: public API model

Choose one model before writing any grants or views.

### Model A — allowlisted base-table columns plus views (lower migration complexity)

- Keep the four existing base tables in exposed `public`.
- Revoke table-level client SELECT.
- Grant client SELECT only on individually approved columns of those four tables.
- Create explicit `security_invoker = true` views with allowlisted columns and publication predicates.
- Keep RLS enabled and test every view.
- **Important limitation:** a caller with column SELECT on an exposed base table can query those granted columns directly through the base-table endpoint. Views improve consistency and limit fields, but this is not a views-only boundary.

This model is a possible compatibility bridge, not a claim that the base tables are hidden.

### Model B — views-only public API (stronger separation, larger migration)

- Move canonical source tables to a schema not exposed through the Data API, or use a carefully designed dedicated view-owner pattern.
- Expose only approved public views in the configured API schema.
- If using `security_invoker = true`, the invoking API role must have privileges on every underlying relation/column. That would re-open direct base-table access if the sources remain exposed. Moving sources to an unexposed schema avoids that direct endpoint, but grants/schema usage and API exposure must be validated.
- An owner-security view can use a dedicated non-login owner with `NOBYPASSRLS`, minimal source-column grants, and RLS policies that deliberately cover that owner. Do not create views as `postgres` and assume this is safe: the view owner can bypass RLS if privileged.
- No SECURITY DEFINER RPC should be used as a generic table gateway.

**Recommendation:** choose Model A as a short-lived compatibility stage only if the application has immediate dependencies on current base-table REST paths. Choose Model B for the intended long-term public/private boundary once the frontend is mapped and a migration rehearsal exists. Do not attempt a rushed table move before checking Edge Functions, foreign keys, views, generated types, PostgREST relations and frontend queries.

Supabase documents that default views use the view owner's permissions, while `security_invoker` views use the caller's permissions and require the caller to have privileges on underlying tables. See the Supabase Views guide: https://supabase.com/docs/guides/database/views

## 4. Target principal model

| Principal | Target access |
|---|---|
| `anon` | SELECT only on explicitly approved public read-model endpoints; no write/DDL-adjacent table privileges |
| `authenticated` ordinary user | Public read model plus own-row workspace operations only |
| Analyst / reviewer / admin | Authenticated staff identities authorized by a private DB role registry and narrow operations; no broad privileges granted to all `authenticated` users |
| `service_role` | Server-side ingestion and automation only; key remains outside browsers |
| `postgres`, `supabase_admin` | Database/platform administration, not application identities |

Do not use `user_metadata` for authorization. Staff role assignment must be performed through a trusted administrative process and not be user-editable. If JWT `app_metadata` is used, account for claim staleness until refresh; the private database role registry is the stronger immediate source of truth.

## 5. Ordered migration programme

The stages below are separate reviewable migrations, but must be rehearsed and released as one coordinated security change. Each migration needs its own forward SQL, verification SQL, and documented recovery procedure.

### Stage 0 — baseline and application compatibility (read-only; prerequisite)

1. Capture the exact production schema, constraints, indexes, policies, grants, default ACLs, function definitions, event triggers, extension versions and table row counts.
2. Export and review the current frontend queries and generated Supabase types.
3. Inspect deployed Edge Function source and all database operations, especially writes and joins. The deployed source currently differs from GitHub.
4. Confirm current Data API exposed schemas and whether GraphQL is used. The 2026 Supabase change to new-table auto-exposure does not revoke existing grants; existing table permissions remain effective.
5. Record all current public endpoint consumers and expected response fields.
6. Establish a versioned migration baseline. The live database currently reports no migration history; do not invent an initial migration that falsely claims it created the existing schema. Reconcile schema state with the repo first.

**Gate:** complete dependency map and a reviewed baseline diff.

### Stage 1 — stop future privilege re-expansion (default ACLs)

1. Inventory `pg_default_acl` per owner, object type, grantee and scope. Distinguish global defaults (namespace OID 0) from schema-specific defaults. A schema-specific REVOKE does not cancel a privilege inherited from a global default.
2. For `postgres`, remove unnecessary global client defaults for tables, sequences and function EXECUTE only after checking all schemas and existing service dependencies.
3. For `supabase_admin`, do **not** apply a global default-privilege change automatically. Its global defaults may affect Supabase-managed objects outside `public`. First inspect all default ACLs and object creation ownership across schemas, then choose a safe scope. A schema-specific REVOKE cannot subtract a global grant. If the global default must remain, require explicit post-create ACL hardening for any new app function/table and monitor it.
4. Preserve only the service-role privileges required by actual ingestion/backend flows. Do not grant new client rights implicitly.
5. Verify by creating disposable test objects under each relevant owner in an isolated database, then inspect effective privileges. Never create/drop probe objects in production.

**Gate:** test objects created under both owners inherit no unintended anon/authenticated access; managed platform objects remain healthy.

### Stage 2 — remove unnecessary existing client table privileges

1. Prepare a per-table matrix, not a blanket revoke-and-regrant guessed from table names.
2. Remove client `TRUNCATE`, `TRIGGER`, `REFERENCES`, `INSERT`, `UPDATE`, and `DELETE` from all research/source/ingestion tables unless a mapped feature explicitly requires a narrow operation.
3. Remove broad table-level SELECT from private research tables.
4. Keep user workspace tables separate: authenticated users may access only rows where `user_id = (select auth.uid())`, with both `USING` and `WITH CHECK` for updates and ownership immutable.
5. Do not grant analyst privileges directly to the shared `authenticated` Postgres role.
6. Preserve server-side ingestion writes only after confirming deployed function needs. Verify service_role access and edge-function behavior in staging.
7. Do not change the four current public dataset read paths until Model A or B and frontend compatibility are approved.

**Gate:** anon/authenticated cannot write, truncate, create triggers or manage foreign keys on research tables; all intended existing app reads/writes pass in staging.

### Stage 3 — public read model and publication gates

1. Create an explicit allowlist for every field, including raw payloads, analyst notes, provider IDs, reviewer metadata, internal scores and source excerpts.
2. Keep `ecosystems`, `ecosystem_metrics_snapshots`, `tokens`, and `token_market_snapshots` as the initial public data scope only until each field and provider's display rights are approved.
3. Do not expose raw payload JSON on `ecosystem_metrics_snapshots` or `token_market_snapshots`; keep provider identifiers private unless provider attribution/display is approved.
4. For future directory data, require explicit publication states and parent gating: related founders, funding rounds, investors, campaigns, reports and unlocks must not be visible if their parent project/round is not public.
5. Keep these private by default: `evidence`, `research_sources`, `ingestion_runs`, `ingestion_records`, `project_metrics_snapshots`, `narratives`, `project_narratives`, analyst notes, internal confidence/risk data and unpublished reports.
6. Create public views only after the security model in Section 3 is selected. No `SELECT *`; no automatic exposure of new fields.
7. Treat provider licensing, attribution and content rights as a separate publication gate, not a database confidence score.

**Gate:** field-by-field approval, rights review, public view definitions and tests proving excluded fields cannot be selected.

### Stage 4 — staff authorization and private research access

1. Create `nexora_private` and revoke schema usage from anon/ordinary authenticated users except where a specific reviewed function requires it.
2. Create a private role registry referencing `auth.users`; deny direct client reads/writes to the registry.
3. Implement a narrow role-check helper. If SECURITY DEFINER is unavoidable, keep it in the unexposed private schema, use a non-superuser/non-BYPASSRLS owner, fixed search_path, fully qualified object names, strict `auth.uid()` authorization and minimal return values. Revoke default EXECUTE and grant only to the required role.
4. Do not make a general-purpose CRUD RPC or return entire rows as JSON.
5. Define specific operations for analyst data entry, reviewer state changes and admin-only role management. Every operation must authorize the caller and validate allowed fields.
6. Add audit records for role changes and editorial decisions.
7. Reviewer-only field restrictions need database-enforced column privileges or narrow RPCs; row-level policies alone cannot restrict which columns of an allowed row are updated.
8. Do not expose a public `nexora_my_roles()` SECURITY DEFINER function merely for UI convenience. If UI role display is required, expose only the caller's own roles through a narrowly scoped function and test its grants.

**Gate:** real Auth identities for ordinary user, analyst, reviewer and admin prove separation; user-editable metadata cannot self-assign roles.

### Stage 5 — preserve and resolve the RLS event-trigger warning

1. Preserve the existing enabled `ensure_rls` event trigger and `public.rls_auto_enable()` function during all earlier stages.
2. Confirm event-trigger firing and function ACL semantics in an isolated clone. Function EXECUTE is generally checked when the trigger is created, not on every event firing; nevertheless, test the actual Supabase PostgreSQL environment.
3. Determine whether the advisor warning is solely about API-role EXECUTE ACLs. The function is an event-trigger function, not an ordinary RPC; do not assume that an event-trigger function is callable through PostgREST.
4. Revoke unnecessary API-role EXECUTE only after verifying event-trigger behavior. Do not drop, disable or replace `ensure_rls` as a shortcut.
5. Create a disposable table in staging as each relevant object owner; verify the trigger enables RLS. Verify failure logging and ensure it does not silently permit unprotected tables.
6. If the trigger/function must be replaced, preserve equivalent protection, owner, search_path, error behavior and event tags, and test rollback before production.

**Gate:** event trigger remains enabled and functional; new public tables are RLS-enabled; advisor finding is resolved or documented with a verified non-RPC explanation.

### Stage 6 — user workspace and notification corrections

Review existing proposals before release:

- `watchlists`: change target check to exactly one of `project_id` or `token_id` (XOR), not merely at least one.
- `alert_rules`: constrain `event_type`, validate filter shape/size and ensure user cannot alter `user_id`.
- `alert_notifications`: ensure `notification.user_id` equals the owner of its referenced alert rule; enforce with composite foreign key or trigger and test cross-user attempts.
- Keep notification insertion/delivery server-side; client must not forge notifications.
- Keep `read_at` update narrowly column-granted and owner-scoped.
- Verify UPDATE has a matching SELECT policy and both USING/WITH CHECK ownership predicates.

**Gate:** cross-user CRUD and notification spoof tests all fail as expected; own-user workflows pass.

### Stage 7 — provider intelligence, funding opportunities and ingestion

These are additive product features, not prerequisites for the initial security boundary. Keep them out of the first security release unless required.

- Keep evidence, reviewer notes, raw provider responses and review events private.
- Public provider directory rows require current country-scoped evidence, approved publication and terms/display rights.
- Published funding programmes/rounds require verified source, current evidence, terms approval and display rights; public views must omit internal notes and reviewer identity.
- Ensure parent publication state gates child rounds.
- Use real FK constraints where possible; polymorphic audit `entity_id` references need a documented integrity strategy.
- Do not expose `raw_payload`, `normalized_payload`, error metadata or processing notes.
- Verify commercial/provider licensing independently before public or commercial use.

**Gate:** evidence and publication lifecycle tests pass, including stale/revoked/parent-unpublished states.

### Stage 8 — indexes and performance

Review the eight proposed foreign-key indexes against the live index inventory and query workload. Add only missing, non-duplicate indexes. Indexes are not security fixes. Use concurrent index creation only where transaction/runner constraints are explicitly handled; test rollback and lock impact.

**Gate:** query plans and write overhead are measured; no redundant index is added.

### Stage 9 — final verification and cutover

Run the consolidated postflight and role matrix against staging:

- RLS enabled on every exposed base table; forced RLS considered where owner bypass is relevant.
- No unexpected table, sequence or function grants to PUBLIC/anon/authenticated.
- No unexpected default ACLs for both object owners.
- No exposed private schema.
- No unapproved public views or functions.
- Every view has the intended security mode and grants.
- Anonymous caller sees only public approved fields/rows.
- Ordinary authenticated user cannot read staff rows or alter research data.
- Analyst/reviewer/admin have only their intended actions.
- Cross-user access fails.
- service_role ingestion works and no secret is present in client code.
- Existing Edge Functions and frontend workflows pass.
- `ensure_rls` remains enabled and works.
- Advisors are reviewed; warnings are not suppressed without evidence.
- Migration application order and rollback have been rehearsed from a fresh restore.

## 6. Existing proposed SQL disposition

| File | Disposition |
|---|---|
| `security-hardening.sql` | Rewrite. Blanket grant model is not aligned with selected public API architecture. Schema-specific default ACL revokes do not cancel global defaults. |
| `research-access.sql` | Do not apply. Staff and public policies overlap on mixed base tables; broad authenticated table grants expose all columns on rows allowed by public policies. Public investors/tokens/providers use overly broad predicates. Public RPC helper requires separate review. |
| `user-workspace.sql` | Retain as draft only. Fix XOR target check and verify user_id immutability, workspace grants and policy composition. |
| `alert-notifications.sql` | Retain as draft only. Enforce alert-rule owner linkage and server-side delivery. |
| `intelligence-ingestion.sql` | Separate feature release. Raw payload stays private; no public SELECT on mixed ingestion/snapshot source tables. |
| `provider-intelligence.sql` | Separate feature release. Public directory requires view/column allowlist and terms evidence; review SECURITY DEFINER functions/trigger owner carefully. |
| `funding-opportunities.sql` | Separate feature release. Public views must exclude evidence excerpts, internal terms/display-rights notes and reviewer identity; parent gating and audit integrity need review. |
| `performance-indexes.sql` | Keep pending duplicate-index/workload review. |
| `security-postflight.sql` | Expand. Include column ACLs, view definitions/options/owners, default ACL global vs schema scope, event-trigger function definition/owner, actual API-role tests, and explicit expected privilege allowlists. |

## 7. Migration history and operational caveat

The live database reports no migration records. This does not mean the schema is empty or safe to recreate. The database already contains 23 tables, functions, extensions and event triggers. Do not run a generic `db reset`, `db push`, baseline migration or schema replacement against production. First reconcile live schema with the Git repository and decide how to establish a baseline without pretending the existing objects were created by a migration that never ran.

Supabase's 2026 Data API exposure change affects automatic exposure of newly created tables; it does not remove grants from existing tables. Existing grants remain effective until explicitly changed. Reference: https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically

## 8. Rollback strategy

Rollback is not simply re-granting all privileges. For each stage:

1. Record exact pre-change ACLs, policies, function definitions, trigger definitions and view definitions.
2. Keep rollback SQL paired with the forward migration and reviewed.
3. Rehearse rollback on the same staging restore.
4. Prefer additive view creation and explicit grants before switching frontend consumers.
5. Do not drop old endpoints/tables until client cutover is verified and a separate retention decision is approved.
6. If a security cutover breaks a workflow, restore only the minimum known-required privilege for the affected operation, with RLS still enabled; do not reapply blanket grants.
7. Restore from backup only under a separately approved incident procedure.

## 9. Remaining blockers before executable SQL

- No frontend query map or generated-type dependency audit has been completed.
- Deployed Edge Function source differs from the repo; database operations must be mapped from deployed code.
- No Auth-enabled staging environment with real distinct user identities is currently confirmed.
- Public API model A vs B has not been approved.
- Exact global and schema-specific default ACL changes, especially for `supabase_admin`, need a dedicated owner/scope review.
- Field-level content and provider display-rights review is incomplete.
- Existing production schema has no migration history baseline.

Until these blockers are cleared, executable SQL would be speculative and could break the existing application or Supabase-managed objects.


## 12. Final decision after dependency and PostgreSQL 17 privilege revalidation

The complete decision, confirmed production facts, architecture constraint, and release gates are recorded in `docs/security/SECURITY-REMEDIATION-DECISION-AND-RELEASE-GATES-2026-12-03.md`.

A fresh privilege revalidation confirmed the PostgreSQL 17 `MAINTAIN` privilege is also granted to `anon`, `authenticated`, and `service_role` on all 23 public base tables. It also confirmed broad future-table, future-sequence and future-function defaults for both `postgres` and `supabase_admin`.

The application dependency review found that the homepage queries two incompatible endpoints (`projects` without an anonymous SELECT policy and missing `market_sentiment_snapshots`), staff pages depend on an absent role RPC, and several proposed feature tables are not live. The two deployed ingestion functions use service-role credentials but do not contain the explicit service-role-claim check present in branch source.

**Final release decision:** do not apply the existing proposed ACL/RLS SQL or create a rushed replacement migration. The shared PostgreSQL `authenticated` role cannot safely represent both ordinary users and staff on mixed-purpose base tables. The target architecture must separate public read models and staff operations. Resolve deployed ingestion authorization, freeze the public API contract, and redesign staff access before writing an executable migration. Production remains unchanged.
