# NEXORA security remediation decision and release gates

**Date:** 3 December 2026  
**Project:** `vbsfwjrezueougnjbtfe`  
**Repository:** `VPWriter50/nexora`  
**Review branch:** `security/remediation-public-data-boundary`  
**Status:** Audit and design complete for the currently available evidence; production remediation deliberately blocked pending architecture and compatibility decisions.

## Executive decision

Do not apply the current proposed SQL to production. The live privilege overgrant is confirmed, but the existing browser application and proposed staff model do not yet provide a safe, compatible target for a blanket privilege revocation.

The immediate deliverable is a controlled security boundary design and a migration/test sequence. No production DDL, DML, grants, default ACLs, RLS policies, function ACLs, Edge Function configuration, secrets or deployments were changed during this work.

## Confirmed production facts

1. PostgreSQL 17.12, 23 public base tables.
2. RLS is enabled on all 23 tables; FORCE RLS is enabled on none.
3. Exactly four current permissive public-read policies exist, all for `anon` SELECT: `tokens`, `ecosystems`, `token_market_snapshots`, and `ecosystem_metrics_snapshots`.
4. The remaining 19 tables have no policies.
5. Each of `anon`, `authenticated`, and `service_role` has effective SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER and PostgreSQL 17 MAINTAIN privileges on all 23 tables. Direct table ACLs show grants by `postgres`, with no grant options.
6. Both `postgres` and `supabase_admin` have broad schema-specific default ACLs in `public`: future tables receive all eight table privileges for those three application roles; future sequences receive SELECT/UPDATE/USAGE; future functions receive EXECUTE for client roles. The default function ACL for `supabase_admin` also requires careful global-vs-schema analysis; a schema-scoped REVOKE cannot cancel a privilege inherited from global defaults.
7. `service_role` has BYPASSRLS and is used by the two deployed ingestion functions. It must remain server-only.
8. Public schema USAGE is granted to PUBLIC and client roles; CREATE is not granted to anon/authenticated.
9. The production `ensure_rls` event trigger is enabled for `CREATE TABLE`, `CREATE TABLE AS`, and `SELECT INTO`. The production `public.rls_auto_enable()` function is SECURITY DEFINER, owned by `postgres`, with fixed `search_path=pg_catalog`.
10. Live Edge Functions are `sync-coingecko-markets` and `sync-defillama-chains`, both version 4 with gateway JWT verification enabled. Their deployed bodies use the service-role key but do not contain the explicit service-role-claim check present in the reviewed Git branch source. This is a separate high-priority authorization issue.
11. The live schema lacks the proposed staff-role RPC and several proposed feature tables. No Auth users/identities were present in the prior inventory.

## Application compatibility facts

- The public homepage reads four current public datasets, but also queries `projects` (which has no current anonymous SELECT policy) and `market_sentiment_snapshots` (absent from live schema).
- Research, portfolio and ingestion pages use `nexora_my_roles()`, absent from live production, and include write workflows to mixed-purpose research tables.
- Workspace tables `watchlists`, `alert_rules`, and `alert_notifications` are absent.
- Funding-programme tables and provider-review tables referenced by branch features are absent.
- The browser uses a publishable key. No service-role key was found in the inspected browser source.
- The branch contains functions that are not deployed. Do not treat proposed branch-only features as live dependencies.

## Critical design constraint

PostgreSQL's `authenticated` role represents all signed-in users. It cannot itself distinguish staff from ordinary users. A staff policy that grants access to every authenticated identity is not safe. RLS policies are permissive by default and combine with OR. Table-level SELECT also exposes every column of rows that any applicable permissive SELECT policy allows.

Therefore:
- Do not grant broad table-level SELECT to `authenticated` on mixed public/internal tables as a shortcut for staff access.
- Do not rely on browser-side role checks or user-editable metadata as authorization.
- Do not combine public publication policies and staff access on mixed-purpose base tables without a field-level exposure design.
- Do not expose `service_role` credentials or leave privileged ingestion endpoints callable by ordinary authenticated users.

## Chosen target direction

**Long-term target: separate public read models from internal source tables, and separate staff operations from ordinary authenticated Data API access.**

1. Public browser access: dedicated, explicitly allowlisted read models in an exposed API schema. Each endpoint has reviewed columns and publication predicates. Avoid exposing internal source tables as a side effect of a public view.
2. Internal source tables: remain private to trusted server-side operations and narrowly scoped staff workflows. Do not rely on the shared `authenticated` role as the staff boundary.
3. Staff authorization: use a trusted role registry and narrowly scoped server-side operations (or a carefully designed non-login DB role/API boundary). Never grant staff-wide base-table access to every authenticated user.
4. Personal workspace: owner-scoped RLS based on `auth.uid()`, immutable ownership, and per-operation tests. This can be a separate later stage after workspace tables are actually approved and deployed.
5. Ingestion: preserve service-role functionality only for server-side scheduled ingestion; enforce service-role-only invocation in the deployed function itself or through an equivalently verified trusted scheduler boundary.
6. Defaults: explicitly review and narrow defaults for both known object owners. Test both schema-specific and global default ACL effects, including function EXECUTE/PUBLIC behavior.
7. RLS: keep RLS enabled on every exposed base table; consider FORCE RLS only after owner/service-role/function compatibility testing. Do not treat FORCE RLS as a substitute for grants.

## Required stages before any production change

### Gate A — stop unsafe proposed migration paths

- Treat `supabase/proposed/public-data-boundary.sql` as a non-executable placeholder.
- Treat `supabase/proposed/security-hardening.sql` as review-only. It is not approved for production application until all downstream browser, staff and ingestion dependencies are resolved.
- Treat `supabase/proposed/research-access.sql` as unapproved. It must not be applied as a way to make the current staff pages work; the shared authenticated role and mixed-table column exposure need a redesigned boundary.
- Keep branch-only features and missing tables out of the production security migration.

### Gate B — resolve deployed ingestion authorization

- Review the actual deployed source and exact invocation mechanism for both live functions.
- Establish whether the scheduler sends a service-role JWT or another trusted identity.
- Verify with live-like end-to-end tests that anonymous and ordinary authenticated invocations are rejected, while only the intended scheduler succeeds.
- Prepare a separate function-only deployment/rollback plan. Do not bundle a function deployment with ACL changes.
- Do not deploy branch source without a source diff, secret/config review and tested rollback.

### Gate C — freeze public API contract

- Decide whether the homepage's current public scope is only the four existing datasets or whether a separately reviewed project-publication read model is required.
- Remove or gracefully handle the homepage's failing/missing `projects` and `market_sentiment_snapshots` reads before changing access.
- Produce exact column allowlists and publication criteria for each public endpoint.
- Confirm Data API exposed schemas and any GraphQL dependencies.

### Gate D — design staff and workspace access separately

- Decide how staff requests reach privileged operations without using broad privileges on the shared `authenticated` role.
- Define admin, analyst and reviewer capabilities and field-level restrictions.
- Create isolated test identities only in a disposable local/controlled environment. Test anonymous, ordinary authenticated, each staff role and service-role separately.
- For workspace features, test cross-user reads/writes, ownership reassignment, deletes, notification ownership and malformed inputs.

### Gate E — build and rehearse the consolidated migration

- Generate one ordered, idempotent, forward migration only after Gates B-D are closed.
- Include existing ACLs, default ACLs for `postgres` and `supabase_admin`, function EXECUTE/PUBLIC defaults, sequence ACLs, policies, view ownership/security mode, and function permissions.
- Add preflight assertions that abort if the live schema differs from the expected 23-table baseline or if unreviewed objects appear.
- Add postflight assertions for all effective privileges, default ACLs, RLS policies, column privileges, public API endpoints and service-role operation.
- Rehearse on the disposable local restore and verify a restore/rollback path. The local rehearsal has no Auth identities and cannot alone certify hosted Auth/PostgREST behavior.

### Gate F — explicit production approval

Only after all prior gates pass:
- Present the complete migration, impact matrix, test evidence, downtime/compatibility implications and rollback script.
- Obtain explicit owner approval for production application.
- Apply during an agreed maintenance window and immediately run the read-only postflight.
- Do not merge or deploy automatically as a side effect of completing this design.

## Local event-trigger compatibility result

The disposable local rehearsal successfully exercised the production function through a temporary event trigger for all three configured command tags:
- `CREATE TABLE` — automatic RLS enablement passed.
- `CREATE TABLE AS` — automatic RLS enablement passed.
- `SELECT INTO` — automatic RLS enablement passed.

Each test was transactional and rolled back. Post-rollback checks confirmed no test trigger or table remained and function ownership returned to `postgres`. The local image rejects the exact production ownership arrangement because its superuser restriction differs; no permanent ownership/ACL workaround was retained.

## Final status

- Read-only production privilege and dependency audit: complete for available evidence.
- Local automatic-RLS function behavior: three command paths passed.
- Production remediation SQL: intentionally not generated/applied because architecture and deployed function authorization gates remain open.
- Production state: unchanged by this work.
- No new hosted project, paid resource, domain, subscription or external infrastructure was created.


## 11. Ingestion authorization follow-up — 3 December 2026

A focused read-only review confirmed that the active pg_cron jobs use a Vault JWT whose decoded role claim is `service_role`, and both Edge Functions retain gateway `verify_jwt=true`. The latest DefiLlama and CoinGecko ingestion records completed successfully (426/426 and 100/100, zero failures respectively).

The deployed handlers nevertheless lack an in-handler role check. Gateway JWT verification establishes token validity, not that the JWT role is `service_role`; therefore a valid anon- or authenticated-role JWT can pass the gateway and reach privileged handler code. The endpoint is not unauthenticated in the sense of accepting missing/invalid tokens, but the caller-role authorization boundary is incomplete.

Minimal candidate patches based on the exact deployed function bodies were prepared under `supabase/deployment-candidates/2026-12-03/`. A normalized comparison confirmed that each candidate preserves the deployed business logic, changing only by adding a service-role claim gate before privileged work. Both keep gateway JWT verification enabled. Candidate code has not yet been Deno-checked or deployed.

The latest pg_net HTTP response records showed a 5-second client wait timeout, while corresponding ingestion rows completed successfully. This is recorded as a separate response-observation issue, not as failed ingestion.

See `docs/security/EDGE-FUNCTION-INGESTION-AUTHORIZATION-REMEDIATION-2026-12-03.md` for credential-safe evidence, test requirements, and deployment/rollback gates. Production functions remain unchanged.


## 12. Production deployment status — 3 December 2026

With explicit owner approval, the two ingestion Edge Functions were deployed individually to the existing production project. Both are ACTIVE at version 5 and retain `verify_jwt=true`. The new handler-level service-role claim guard is present in each deployed source. No database, ACL, RLS, Vault, scheduler, or application data changes were made.

The first GitHub Actions Deno workflow run failed on formatting and skipped type checking. The workflow was corrected to run Deno type checks separately; its result is pending. Do not mark type validation complete until the new run passes.

A post-deployment scheduled run is also still required to confirm the Vault scheduler JWT passes the new guard and that each ingestion completes successfully. A controlled valid anon/authenticated-token rejection test remains outstanding. The prior successful scheduled runs predate version 5.

Current release gate: deployed with JWT gateway verification intact; awaiting Deno type-check and post-deployment scheduler/authorization verification. See `docs/security/EDGE-FUNCTION-INGESTION-AUTHORIZATION-REMEDIATION-2026-12-03.md`.


### Post-deployment execution evidence — 3 December 2026

Both version 5 functions were invoked using the existing Vault-backed scheduler service-role JWT. CoinGecko returned HTTP 200 and processed 100/100 records; DefiLlama returned HTTP 200 and processed 426/426 records. Both ingestion-run rows were confirmed `completed`, with zero failures and no error details. This verifies that the intended service-role scheduler credential passes the new in-handler guard and the ingestion logic remains operational.

Strict Deno type checking is not yet green: the CoinGecko candidate reports existing Supabase client query type inference errors (`never`) at database operations, not at the newly added JWT helper. The CI workflow now checks both candidates independently; latest run was pending at the time of this note. The initial formatting failure was style-only. Do not use blanket type-check suppression as a shortcut.


### Final verification qualification

The revised Deno 2.9.8 workflow completed and ran strict type checks independently for both candidates. Both fail on existing untyped Supabase client database query operations whose schema generic resolves to `never`; the diagnostics do not point to the new JWT role-check helper. Both production functions nevertheless passed controlled service-role invocation tests and completed their ingestion runs successfully. A valid anon/authenticated-role rejection request has not yet been independently executed, so that negative-path test remains open.


## 13. Fresh production least-privilege audit — 3 December 2026

A fresh read-only `aclexplode` review confirms that all 23 public tables explicitly grant all eight PostgreSQL 17 table privileges (SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) to each of `anon`, `authenticated`, and `service_role`. No grant option is set. RLS remains enabled on 23/23 tables, FORCE RLS on 0/23, and the only four policies are permissive anonymous SELECT policies on `ecosystems`, `ecosystem_metrics_snapshots`, `tokens`, and `token_market_snapshots`. The other 19 tables have no policies.

Schema-specific default ACLs for both `postgres` and `supabase_admin` reproduce the broad table grants on future public tables, broad sequence privileges, and EXECUTE on future functions. Therefore, a remediation must address current ACLs and defaults for both owner roles; changing only current objects would not be durable. No production ACL/default privilege/policy/RLS change was made.

A detailed read-only report is at `docs/security/PRODUCTION-LEAST-PRIVILEGE-AUDIT-2026-12-03.md`.

### Recommended next security milestone

Design and stage a public-data boundary before changing ACLs: explicitly approve public datasets and columns; create narrow public read models; retain operational and research tables behind server-side authorization; keep service_role server-side; then revoke excessive current client grants and correct defaults for both `postgres` and `supabase_admin`. Validate all app reads and writes, Edge Functions, cron ingestion, and rollback in the isolated local rehearsal environment before production changes.

This is a design recommendation only, not approval to change production ACLs. The valid-anon-JWT runtime rejection test also remains outstanding; service-role invocation is verified.
