# NEXORA Live Frontend and Data API Compatibility Addendum — 2026-12-03

## Scope

This addendum records read-only release-gate checks against the live Cloudflare Pages deployment and production Supabase Data API, plus isolated local PostgREST and restored-database rehearsals of the proposed restricted ACL state. No production database, API, deployment, grant, policy, function, or scheduler changes were made.

## Deployment parity

The live asset at `https://nexora-60v.pages.dev/` was downloaded and compared byte-for-byte with `https://raw.githubusercontent.com/VPWriter50/nexora/main/index.html`.

- Result: PASS — byte-for-byte identical.
- SHA-256 for both files: `f2e6093b04dee6db7dd1a551953b74033129f7500509bc9cf929251d1ca671a5`.
- Reviewed GitHub `main:index.html` blob at time of source review: `f4493a6e3205c9f4625850ac38b8f453d56ac223`.

## Live Data API compatibility baseline

The four deployed frontend GET requests were repeated from the user's terminal using the publishable key extracted locally from the deployed HTML. The key was not printed or included in this report.

| Public table | HTTP result | Returned rows |
|---|---:|---:|
| `ecosystems` | 200 | 427 |
| `ecosystem_metrics_snapshots` | 200 | 1,000 |
| `tokens` | 200 | 105 |
| `token_market_snapshots` | 200 | 500 |

Result: PASS for the current production grants and current deployed frontend request contract.

## Isolated PostgREST rehearsal after proposed ACL restrictions

### Environment and safety boundary

- Database: disposable local rehearsal container `nexora-security-rehearsal-20261203`, Supabase Postgres `17.12.0.002`, localhost-mapped database port `55433`.
- API: PostgREST `16.6`, image digest `sha256:5ce030c153500fe90ba157da4da8ba99ab51d3bc7b95e071bd0b544b67a632f7`.
- A temporary `nexora_api_rehearsal` login was created only in this isolated database. It was `NOINHERIT`, not superuser, did not have `BYPASSRLS`, could SET ROLE to `anon` and `authenticated`, and could not SET ROLE to `service_role`.
- The Supabase-reserved `authenticator` role was not modified.
- PostgREST was bound to `127.0.0.1:3000` and used a temporary local JWT secret and password. Neither credential is recorded here.
- The rehearsal database contained schema only and no production data or fixtures.

### HTTP results

| Request identity | Endpoint | HTTP result | Rows |
|---|---|---:|---:|
| `anon` | `/ecosystems` | 200 | 0 |
| `anon` | `/ecosystem_metrics_snapshots` | 200 | 0 |
| `anon` | `/tokens` | 200 | 0 |
| `anon` | `/token_market_snapshots` | 200 | 0 |
| `anon` | restricted `/projects` | 401 | — |
| `authenticated` | restricted `/tokens` | 403 | — |
| `anon` | `/rpc/rls_auto_enable` | 401 | — |
| `authenticated` | `/rpc/rls_auto_enable` | 403 | — |

Result: **8/8 HTTP checks passed.**

The four allowed endpoints returned HTTP 200, proving that PostgREST accepted the anonymous role and restricted column-level access. They returned zero rows because the rehearsal database was schema-only. This does not establish populated-record compatibility, data correctness, or frontend rendering with production records. The live production baseline above establishes that populated records currently exist and are returned under the existing grants, but does not by itself prove populated results after the proposed ACL change.

### Cleanup

- Temporary PostgREST container stopped and removed.
- Temporary environment/credential file removed.
- Temporary `nexora_api_rehearsal` database role dropped and verified absent.
- Disposable security rehearsal database remained running.
- The two preserved restore environments were not modified.

## Current Supabase project and linter snapshot

Read-only project metadata reported:

- Project ref: `vbsfwjrezueougnjbtfe`
- Status: `ACTIVE_HEALTHY`
- Region: `ap-south-1`
- PostgreSQL: `17.12.0.002`

The current Supabase issue/linter report includes:

- Two warning findings for `public.rls_auto_enable()`: anon and authenticated can execute this SECURITY DEFINER function through the Data API RPC endpoint. The proposed ACL change revokes execution from PUBLIC and client roles; this finding is consistent with the intended remediation.
- 19 informational `RLS enabled, no policy` findings. These are the 19 tables intentionally lacking client-facing policies; retain the current locked-down posture unless a separate access requirement is approved.
- Eight informational unindexed foreign-key findings and nine informational unused-index findings. These are outside the scope of this ACL release and must not be mixed into this rollout.

## Global function EXECUTE default-privilege rehearsal

A further rollback-only test evaluated PostgreSQL's implicit global PUBLIC EXECUTE default for functions created by the `postgres` role.

### Test behavior

- Applied `ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC` inside a transaction.
- Created temporary functions in both `public` and a separate temporary schema.
- Inspected each function's stored ACL and effective execution privileges for `anon`, `authenticated`, and `service_role`.
- Confirmed both functions stored only `{postgres=X/postgres}`; all three client-role execution checks were false.
- Confirmed a separate explicit `GRANT EXECUTE` to `anon` works in a prior allowlist probe.
- Confirmed an existing function's privileges were unchanged by the default-privilege alteration.
- Confirmed the pre-existing `storage` schema-specific defaults for `anon`, `authenticated`, and `service_role` remained present.
- Rolled back each test transaction and verified all temporary functions and schemas were removed and the global default state restored.

### Diagnostic discrepancy retained

An earlier exploratory test reported `anon` could execute a newly created `public` function after the global revoke. A subsequent direct stored-ACL inspection and a repeat consistency test did not reproduce that result: both newly created functions had only the owner EXECUTE ACL and all client-role checks were false. The earlier result is retained as a discrepancy, not represented as a passed assertion. The repeat test is the verified result for the tested local environment.

### Scope and limitations

This demonstrates the local behavior for functions created by `postgres`. It does not alter or resolve the separate `supabase_admin` default-privilege boundary, and it does not establish that all platform-managed function creation paths use the `postgres` role. The `storage` schema's explicit client-role defaults remain as configured and require their own function-by-function review if they are in scope.

No production default privileges or function ACLs were changed. The test used transaction rollback; it was not a persistent migration rehearsal.

## Production postgres-owned function inventory and default ACLs

A read-only catalog inventory was run against production project `vbsfwjrezueougnjbtfe`. It did not expose function bodies or modify database state.

- `public`: one `postgres`-owned function, `rls_auto_enable()`. It is `SECURITY DEFINER` and its current ACL grants EXECUTE to `PUBLIC`, `anon`, `authenticated`, and `service_role`. This remains the direct application-facing function targeted by the proposed migration.
- `extensions`: 49 `postgres`-owned functions; none are `SECURITY DEFINER`. Forty-eight have an explicit `PUBLIC EXECUTE` ACL; `pg_stat_statements_reset(...)` does not. These are existing extension-function ACLs and are not changed by a default-privilege alteration. Do not bulk-revoke them in this release without a separate dependency review.
- Production `postgres` function defaults currently include schema-specific entries for `public` and `storage`. The `public` entry grants EXECUTE to `postgres`, `anon`, `authenticated`, and `service_role`; the `storage` entry has the same client-role grants. No global `postgres` function-default row was present in the catalog query, so PostgreSQL's built-in global default PUBLIC EXECUTE remains effective unless explicitly revoked.
- The proposed global revoke affects future functions created by `postgres`; it does not change existing function ACLs. The accompanying `public` schema-specific revokes remove future client-role defaults in `public`. The `storage` schema-specific grants remain unchanged.

### Updated proposed migration scope

The proposal includes `ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`, plus postflight assertions that the global PUBLIC grant and `public` schema-specific client-role function defaults are absent. The rollback restores the former global PUBLIC default explicitly. This is a proposal on the remediation branch, not a production change.

The separate `supabase_admin` default-privilege boundary remains unresolved and is not modified. Platform-created functions owned by `supabase_admin` may still receive the reserved schema-specific defaults. A function-by-function review of extension APIs or `storage` functions is outside this release's scope.

## Combined global and public-schema function-default rehearsal

A rollback-only consistency test applied both of the proposed `postgres` creator-default changes in the isolated rehearsal database:

- Global: `ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`.
- Schema-specific: revoke EXECUTE from `anon`, `authenticated`, and `service_role` for future functions in `public`.

Two new functions were created, one in `public` and one in a separate temporary schema. Both stored only `{postgres=X/postgres}`; `anon`, `authenticated`, and `service_role` all failed effective EXECUTE checks. The pre-existing `storage` schema defaults remained unchanged, including EXECUTE for `anon`, `authenticated`, and `service_role`. The transaction rolled back; both functions and the temporary schema were removed, and the global default was restored.

This closes the local behavioral test for the combined `postgres` global and `public` schema-specific function defaults. It does not prove coverage of all Supabase-managed function creation paths or resolve `supabase_admin`-owned defaults. The earlier exploratory `anon=true` result remains documented as a non-reproduced discrepancy.

## Full ACL proposal rehearsal on a restored database

### Environment and source integrity

- Target: disposable local container `nexora-restore-rehearsal-20261203`, Supabase Postgres `17.12.0.006`, bound to localhost port `55435`.
- The target was restored from the verified NEXORA backup rehearsal dump; restore used `pg_restore --username=postgres` and the reviewed restore list.
- The proposal was downloaded from branch `security/remediation-public-data-boundary` and its Git blob SHA was checked against `6fcb494ad20c022cae66cf3e3c9425b2452a970c` before execution.
- The SQL proposal completed and committed on this isolated restored target. This was not a production execution.

### Independent post-execution inventory

- 23 public base tables; all 23 have RLS enabled; zero have FORCE RLS.
- The four pre-existing public SELECT policies remained exactly unchanged: ecosystems, ecosystem metrics snapshots, tokens, and token market snapshots.
- `anon` and `authenticated` have zero table-level SELECT, INSERT, UPDATE, or DELETE privileges across the 23 public tables.
- `service_role` retains SELECT, INSERT, UPDATE, and DELETE on all 23 public tables.
- `anon` has exactly 31 column-level SELECT grants, with no other column privileges; `authenticated` has zero column privileges.
- An explicit expected-versus-actual comparison of the 31-column allowlist returned zero missing or unexpected columns.
- The helper function `public.rls_auto_enable()` is not executable by `anon`, `authenticated`, or `service_role`.
- The `ensure_rls` event trigger remains enabled, owned by `postgres`, invokes `rls_auto_enable()`, and is tagged for `CREATE TABLE`, `CREATE TABLE AS`, and `SELECT INTO`.
- Postgres-owned global and `public` schema default ACLs contain only the `postgres` owner grants. Existing `storage` defaults for client roles remain unchanged by design.

### Transactional DDL and function-default tests

Within a transaction that was rolled back:

- A new function created in `public` and another created in a separate schema both stored only `{postgres=X/postgres}`; effective EXECUTE checks for `anon`, `authenticated`, and `service_role` were all false.
- `CREATE TABLE`, `CREATE TABLE AS`, and `SELECT INTO` each caused the event trigger to enable RLS, without enabling FORCE RLS.
- All three probe tables, both probe functions, and the temporary schema were verified absent after rollback.

### Real SQL behavior under the anon role

A separate transaction used `SET LOCAL ROLE anon`:

- A real query selecting the allowed `id`, `name`, and `category` columns from `public.ecosystems` succeeded and returned three rows.
- `SELECT * FROM public.tokens LIMIT 0` failed with insufficient privilege, as expected.
- An INSERT attempt against `public.ecosystems` failed with insufficient privilege, as expected.
- The transaction was rolled back and the role reset.

### Interpretation and limits

The restored-database rehearsal now validates the proposal against the restored schema and data, including actual permitted and denied SQL operations. It closes the earlier requirement for a persistent application of the complete proposal on a fresh restored disposable database. It does not constitute a PostgREST HTTP test against this restored data-bearing target; the separate PostgREST test above was schema-only and returned zero rows.

The rollback path has been transactionally reviewed in the earlier security rehearsal, but a separate persistent rollback-and-reapply cycle on this restored target has not been performed. The local test also does not resolve the reserved `supabase_admin` defaults or prove every Supabase platform-managed object-creation path.

**Rehearsal gate:** complete ACL proposal successfully applied and independently verified on the restored disposable database; transactional behavior and direct SQL allow/deny checks passed. **Production remains unchanged.** Before any production rollout, the remaining release gates are: resolve or formally accept reserved `supabase_admin` residuals and creator paths; decide whether populated-data PostgREST HTTP compatibility is mandatory and test it safely if so; create and verify a fresh production recovery checkpoint; review the exact final SQL, its hash, scope and rollback; and obtain explicit production approval.


## Production `supabase_admin` default-privilege boundary review

A read-only production catalog investigation was completed on project `vbsfwjrezueougnjbtfe` (PostgreSQL `17.12.0.002`). No role memberships, default privileges, object ACLs, extensions, schemas, or API settings were changed.

### Platform constraint confirmed

Supabase's current Knowledge Base explains that `supabase_admin` is a reserved internal superuser role and its default privileges cannot be changed by the project `postgres` role. Supabase reserves membership in `supabase_admin`; `postgres` cannot become a member or `SET ROLE` to it. The defaults apply only to objects created by `supabase_admin`, not objects created by `postgres`. The Knowledge Base further explains that revoking grants on an object owned by `supabase_admin` from `postgres` does not remove grants that `supabase_admin` itself issued. See [Supabase: Can't change the default privileges of supabase_admin in the public schema](https://supabase.com/kb/troubleshooting/cant-change-the-default-privileges-of-supabase_admin-in-the-public-schema-448af9) and [Supabase: Revoking privileges on Storage, pg_cron, Vault, and extension objects has no effect](https://supabase.com/kb/troubleshooting/revoking-privileges-on-storage-pg_cron-vault-and-extension-objects-has-no-effect-916576).

### Production catalog findings

- `supabase_admin` is a reserved superuser; `postgres` is not a superuser and is not a member of `supabase_admin`. The client roles `anon` and `authenticated` are neither superusers nor `BYPASSRLS`. `service_role` has `BYPASSRLS` as expected.
- `supabase_admin` has schema-specific default ACLs for tables, sequences, and functions in `public` and `graphql_public`, granting Data API roles broad privileges on objects it creates there. Similar defaults exist in platform schemas such as `graphql`, `cron`, `extensions`, and `realtime`.
- The read-only inventory found **zero existing objects in the `public` schema owned by `supabase_admin`** (no relations or routines). Therefore the reserved `supabase_admin` defaults are a future-object/extension-creation residual, not an existing `supabase_admin`-owned public object exposure in this snapshot.
- Installed extensions owned by `supabase_admin` are currently located in `pg_catalog` (`pg_cron`, `plpgsql`), `extensions` (`pg_net`), and `vault` (`supabase_vault`). No installed extension is currently installed in `public`. Other listed extensions are owned by `postgres` and located in `extensions`.
- Existing `supabase_admin`-owned routines in `graphql_public` include `graphql_public.graphql(text,text,jsonb,jsonb)`, which is SECURITY INVOKER (not SECURITY DEFINER). Existing `vault` SECURITY DEFINER routines are not executable by `anon` or `authenticated`; the `vault` schema is not usable by those roles. The `cron` schema is not usable by API roles. `extensions` and `graphql_public` have schema USAGE for API roles; `net` has PUBLIC USAGE, but the Data API exposed-schema configuration is separate from schema USAGE.
- A catalog lookup of database/role startup settings did not expose a `pgrst.db_schemas` setting. Therefore the precise live Data API exposed-schema list was not independently established from SQL in this review. Supabase documentation states that the Data API serves only schemas configured in Data API settings and defaults to `public` and `graphql_public`; verify the dashboard setting before relying on a non-default configuration. See [Supabase: Using Custom Schemas](https://supabase.com/docs/guides/api/using-custom-schemas) and [Supabase KB: revoking privileges on platform schemas](https://supabase.com/kb/troubleshooting/revoking-privileges-on-storage-pg_cron-vault-and-extension-objects-has-no-effect-916576).

### Decision and compensating controls

**Recommended disposition: treat the reserved `supabase_admin` default-ACL boundary as a documented, platform-imposed residual; do not attempt to modify it. Owner acceptance is still pending and must be recorded before production approval.** This is a platform-imposed boundary, and attempts to change it using `postgres` are unsupported and fail by design. The current snapshot has no `supabase_admin`-owned objects in `public`, and no installed extension is currently located in `public`.

Apply these operational controls going forward:

1. Install extensions into the `extensions` schema or their required dedicated schema where supported; do not install extensions into `public` merely by default. Supabase documents that the Dashboard extension installer generally uses `extensions`, while some extensions require another schema.
2. Before and after any extension install, upgrade, or schema relocation, inventory new objects in `public` and their owners, ACLs, SECURITY DEFINER status, and schema exposure. Treat any new `supabase_admin`-owned object in `public` as a release-review item.
3. Do not attempt blanket revokes against platform-owned `cron`, `vault`, `storage`, `extensions`, or `realtime` objects. Supabase documents that these grants are platform-managed and may not be revocable by `postgres`; platform APIs and RLS govern their intended access.
4. Keep the application-facing `public` schema grants and RLS policies explicitly managed by the `postgres` role as in the proposed ACL migration. This does not eliminate the reserved creator path, but it closes the application-owned object path.

Any eventual acceptance must be limited to the documented platform-reserved `supabase_admin` creator defaults. It must not be interpreted as acceptance of arbitrary future objects in `public` or blanket approval of the `graphql_public` API surface. Owner sign-off is pending, and the exact exposed-schema setting remains a dashboard verification item.

### References

- [Supabase Knowledge Base: Can't change the default privileges of supabase_admin in the public schema](https://supabase.com/kb/troubleshooting/cant-change-the-default-privileges-of-supabase_admin-in-the-public-schema-448af9)
- [Supabase Knowledge Base: Revoking privileges on Storage, pg_cron, Vault, and extension objects has no effect](https://supabase.com/kb/troubleshooting/revoking-privileges-on-storage-pg_cron-vault-and-extension-objects-has-no-effect-916576)
- [Supabase Docs: Using Custom Schemas](https://supabase.com/docs/guides/api/using-custom-schemas)
- [Supabase Docs: Securing your API](https://supabase.com/docs/guides/api/securing-your-api)


## Supabase advisor refresh — 2026-12-03

A fresh read-only advisor run was completed after the restored-database ACL rehearsal. Project status remained `ACTIVE_HEALTHY`; no production SQL, grants, policies, functions, settings, or deployment state was changed by this check.

### Security findings

- The advisor still reports one `SECURITY DEFINER` routine executable by anon and one executable by authenticated: `public.rls_auto_enable()`. This is the known production finding targeted by the proposed ACL release. It remains open until the approved proposal is applied and verified in production.
- The advisor reports 19 tables with RLS enabled and no policies. These are the intended deny-by-default tables in the current access model. Do not add policies simply to silence the informational lint; any future client access requires a separately specified authorization model and review.

### Performance findings (out of scope)

- Eight foreign-key constraints are reported without covering indexes: `funding_investors.investor_id`, `narratives.parent_narrative_id`, `project_ecosystems.ecosystem_id`, `project_founders.founder_id`, `project_metrics_snapshots.provider_id`, `project_metrics_snapshots.token_id`, `project_updates.source_id`, and `token_unlocks.source_id`.
- Nine indexes are reported unused in the advisor snapshot: `idx_projects_sector`, `idx_projects_status`, `idx_projects_discovered`, `idx_campaign_project`, `idx_reports_project`, `idx_metrics_project_date`, `idx_metrics_name_date`, `idx_narratives_status`, and `idx_project_narratives_narrative`.
- These are informational observations, not automatic instructions to create or drop indexes. Validate workload, query plans, write overhead, and index usage over a representative operating period before making any index change. They are not part of the ACL migration and should be tracked as a separate performance task.

**Result:** the advisor refresh corroborates the known function-execution release blocker and records separate informational findings. No remediation was applied by this advisor check.


## Data API exposed-schema setting verified from Dashboard — 2026-12-03

The project owner checked Supabase Dashboard → Project Settings → API → Exposed schemas and reported the exact configured list as:

- `graphql_public`
- `public`

This closes the earlier uncertainty about the configured exposed-schema list. It confirms that both the application `public` schema and the platform `graphql_public` schema are in the Data API exposure boundary. Schema exposure alone does not grant object privileges, but it means objects in either schema must be included in the API-surface inventory. The previously recorded catalog finding remains relevant: the existing `graphql_public.graphql(text,text,jsonb,jsonb)` routine is SECURITY INVOKER, not SECURITY DEFINER. The reserved `supabase_admin` default ACLs for future objects in `graphql_public` remain a platform-imposed residual and must be included in owner acceptance; do not infer that the schema is harmless merely because the current routine is SECURITY INVOKER.

No project setting or production database state was changed during this verification. Before rollout, retain an inventory of all current relations and routines in both exposed schemas, including owner, effective anon/authenticated privileges, and SECURITY DEFINER status, and re-run the same inventory after any migration or extension change.


## Production exposed-schema ACL inventory — 2026-12-03

After the owner verified the Data API exposed-schema setting as `public` and `graphql_public`, a fresh read-only SQL catalog inventory was run against production project `vbsfwjrezueougnjbtfe` for relations and routines in both exposed schemas.

### Relation ACLs in `public`

- The inventory found 23 public base tables, all owned by `postgres`, all with RLS enabled and FORCE RLS disabled.
- Direct relation ACLs currently grant each of `anon`, `authenticated`, and `service_role` all eight PostgreSQL 17 relation privilege types on all 23 tables: SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, and MAINTAIN. This is 184 direct role/privilege entries per role across the 23 tables.
- This is the current production baseline, not the proposed target state. RLS remains an independent row-level gate: the four existing SELECT policies are the only client-facing read policies; the other 19 tables have no policies, and no client DML policies were found. The proposed migration intentionally removes broad anon/authenticated table-level grants and preserves only the reviewed 31-column anonymous SELECT allowlist on the four approved read tables; service_role retains its operational DML access.

### Objects and routine exposure

- No relations were returned in `graphql_public` by the exposed-schema relation inventory.
- The only routine returned in the two exposed schemas was `graphql_public.graphql("operationName" text, query text, variables jsonb, extensions jsonb)`, owned by `supabase_admin`, SECURITY INVOKER, with EXECUTE available to `anon`, `authenticated`, and `service_role`. This is the platform GraphQL entry point. SECURITY INVOKER means its database operations run with the invoking role's privileges; it must not be confused with a SECURITY DEFINER privilege escalation.
- `public.rls_auto_enable()` remains the only other routine in these exposed schemas in this inventory. It is owned by `postgres`, SECURITY DEFINER, and currently executable by all three API roles. This is the direct security finding the proposal is designed to close.

### Interpretation

The verified exposed-schema list does not reveal an additional application relation surface in `graphql_public`, but it confirms the GraphQL entry point itself is exposed and callable. The material current application issue remains the broad table-level ACL baseline in `public` combined with the four explicit read policies, plus the callable SECURITY DEFINER helper. The restored-target proposal rehearsal demonstrated the intended narrowed privilege state, but production remains on the current baseline until an approved migration is executed.

No production state was changed by this inventory. The exact dashboard schema list and this catalog inventory are now recorded; the populated-data PostgREST rehearsal, fresh verified recovery checkpoint, residual-risk owner acceptance, and explicit production approval remain release gates.


## Owner decision and production change authorization — 2026-12-03

The project owner explicitly replied “go ahead” to the combined decision request to accept the documented `supabase_admin` platform-imposed residual and authorize the exact reviewed ACL proposal for production. Record this as owner acceptance of that residual and authorization in principle for the proposal at SHA `6fcb494ad20c022cae66cf3e3c9425b2452a970c`.

**Execution remains on hold pending the remaining operational safety gates.** The proposal itself is marked “DO NOT RUN IN PRODUCTION YET” and requires a fresh backup and successful rehearsal. At the time of this decision, the fresh recovery checkpoint has not been verified, and populated-data PostgREST HTTP compatibility after the narrowed ACLs has not been demonstrated. The Supabase project migration listing also returned an empty migration history, so the proposal is currently an untracked SQL artifact rather than a recorded production migration. Do not treat owner authorization as evidence that these independent safety checks have passed.

Before execution: obtain and verify a fresh production database backup with a recoverable artifact/restore checkpoint; run the populated-data PostgREST compatibility test on the isolated restored target with the proposal applied (including the four approved endpoints and restricted endpoints); preserve the exact proposal SHA and reviewed rollback; then apply as a tracked production migration and run post-deployment SQL and HTTP verification. If the backup/rehearsal cannot be completed, keep production unchanged and report the specific blocker.


## Populated-data PostgREST compatibility after proposed ACL restrictions — 2026-12-03

A second PostgREST rehearsal was completed against the restored, data-bearing disposable database after the exact ACL proposal at SHA `6fcb494ad20c022cae66cf3e3c9425b2452a970c` had been applied and independently verified.

### Environment and identity

- Database: local restored rehearsal container `nexora-restore-rehearsal-20261203`, PostgreSQL `17.12.0.006`, localhost database port `55435`.
- API: PostgREST `16.6`, container `nexora-postgrest-acl-test-20261203`, bound to `127.0.0.1:3000`.
- The API used a dedicated temporary login with SET membership for the API roles; the reserved Supabase `authenticator` role was not modified.
- Requests in this populated-data pass omitted Authorization/JWT headers and therefore exercised PostgREST's configured anonymous role (`anon`). No API key or credential was recorded in this report.
- This was an isolated local rehearsal only. No production API, database, or deployment was contacted or modified.

### HTTP results

Each approved endpoint returned HTTP 200 and a non-empty JSON array (three rows returned per request), using only the reviewed column allowlist:

| Request identity | Endpoint | HTTP | Rows |
|---|---|---:|---:|
| `anon` | `/ecosystems?select=id,name,category,gecko_id,token_symbol&limit=3` | 200 | 3 |
| `anon` | `/ecosystem_metrics_snapshots` with approved five-column projection | 200 | 3 |
| `anon` | `/tokens` with approved twelve-column projection | 200 | 3 |
| `anon` | `/token_market_snapshots` with approved nine-column projection | 200 | 3 |
| `anon` | restricted `/projects?select=*&limit=1` | 401 | — |
| `anon` | `POST /rpc/rls_auto_enable` | 401 | — |

Result: **6/6 anonymous HTTP checks passed against populated restored data.** The approved projections remained readable; the restricted table and SECURITY DEFINER helper RPC were denied.

The RPC request returned HTTP 401. Its response body was not captured because the local shell did not resolve the `cat` utility; the HTTP status was captured directly by curl. This does not affect the access-denial result.

### Scope and limitations

- This pass closes the previously open populated-data PostgREST compatibility gate for the anonymous role on the four approved endpoints and the two restricted endpoints listed above.
- Authenticated-role HTTP checks were not repeated in this populated-data pass. The independent restored-database SQL privilege checks remain verified: `authenticated` has no table-level privileges or column grants on the 23 public tables and cannot execute `public.rls_auto_enable()`; the earlier schema-only PostgREST test also returned 403 for authenticated access to restricted `tokens` and the helper RPC.
- The test used a three-row sample per approved endpoint; it verifies API compatibility and non-empty results, not complete dataset equality or every frontend interaction.
- The temporary API container and temporary database login are disposable local test resources. Production remains unchanged.

**Updated release-gate status:** populated-data anonymous PostgREST compatibility is complete. The remaining hard operational gate is a fresh production recovery checkpoint with a recoverable backup artifact and verified restore path. Preserve the exact proposal SHA and rollback; do not apply the production migration until the backup gate is complete and the final production execution checklist is satisfied.

## Production ACL migration applied — 2026-12-03

The owner-authorized ACL proposal was applied to production as the tracked migration `public_client_acl_boundary_2026_12_03` after the isolated restore rehearsal and populated-data anonymous PostgREST compatibility checks were completed.

- Exact reviewed SQL blob SHA: `6fcb494ad20c022cae66cf3e3c9425b2452a970c`.
- Supabase migration history now contains version `20261203123826` named `public_client_acl_boundary_2026_12_03`.
- Supabase project remained `ACTIVE_HEALTHY` at the time of verification.
- Production postflight catalog checks: 23 public base tables; RLS enabled on all 23; four public policies unchanged.
- Anonymous table-level SELECT grants: 0.
- Authenticated table-level SELECT grants: 0.
- Anonymous column-level SELECT grants: exactly 31.
- Authenticated column-level grants: 0.
- Service-role SELECT and INSERT table grants: retained on all 23 public tables.
- `public.rls_auto_enable()` EXECUTE privilege: false for anon, authenticated, and service_role.
- Approved anonymous `ecosystems.name` column SELECT: true.
- Restricted `projects` table SELECT and `tokens.contract_address` column SELECT: false.
- Post-migration Supabase security issue report no longer returned the two SECURITY DEFINER helper execution warnings. Informational findings remain for 19 RLS-enabled tables with no client policy, eight unindexed foreign keys, and nine unused indexes; these are not permission failures and were not changed.

The production migration completed successfully and is recorded in Supabase migration history. This is distinct from the earlier local restore rehearsal.

## Frontend build progress — 2026-12-03

The repository's `main:index.html` was updated in commit `9fc7ba14b07be16240a44ef8e2e410f4d8b49b3b` to add an Ecosystem Intelligence page backed by the approved public Supabase read columns. It includes registry counts, category filtering, text search, and latest stored TVL observation display. It uses only fields included in the 31-column anonymous allowlist.

The README was updated in commit `36582963b6046dfc957865566cc9748fdba46994` to describe the current live Supabase project, production schema, deployed Edge Functions and current integration status; it explicitly warns against running the legacy starter `schema.sql` against production.

The following frontend/database integrations are present in the codebase:
- Supabase Ecosystem Intelligence registry and historical TVL snapshots.
- Supabase Token Intelligence registry and market snapshots.
- DefiLlama live protocol/TVL browser data.
- DEX Screener live pair-search browser data.
- Existing server-side Edge Functions `sync-defillama-chains` and `sync-coingecko-markets`, both active with JWT verification enabled.

Production ingestion history showed successful daily runs for DefiLlama (426 records discovered/processed) and CoinGecko (100 records discovered/processed), with zero reported failures in the latest recorded runs.

Cloudflare Pages deployment of the new GitHub main-branch commit has not been independently confirmed in this report. The Google Drive/off-device copy of the logical dump is intentionally deferred at the owner's request. The dump and local restore rehearsal remain verified locally, but off-device disaster-recovery protection is still outstanding.

A follow-on dashboard update was committed to `main` as `ff81bf5a9cd1a509cf57bceb44e5088f8523e667`. The overview KPI cards now populate ecosystem count, category count and token count from the same live Supabase read payload rather than showing static sample figures. The Cloudflare Pages deployment status remains unverified.
