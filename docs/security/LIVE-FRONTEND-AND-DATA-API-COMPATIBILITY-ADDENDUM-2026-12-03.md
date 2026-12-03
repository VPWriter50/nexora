# NEXORA Live Frontend and Data API Compatibility Addendum — 2026-12-03

## Scope

This addendum records read-only release-gate checks against the live Cloudflare Pages deployment and production Supabase Data API, plus an isolated local PostgREST rehearsal of the proposed restricted ACL state. No production database, API, deployment, grant, policy, function, or scheduler changes were made.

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
- The rehearsal database contained schema but no production data or fixtures.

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

## Release decision

The deployment parity, current live Data API baseline, SQL-level ACL rehearsal, and local PostgREST HTTP permission rehearsal gates are closed. The PostgREST rehearsal is a permission/HTTP-contract test on an empty schema-only database, not a populated-data acceptance test.

The following gates remain open:

1. Resolve or formally accept the known future-object privilege residuals: Supabase-reserved `supabase_admin` default privileges and PostgreSQL's implicit global PUBLIC EXECUTE default for newly created functions.
2. Confirm a fresh, verified production recovery checkpoint immediately before any rollout.
3. Present the final exact migration, hash, scope, rollback, and observed residual risks for explicit production approval.
4. If populated-data compatibility after restriction is required as a release criterion, arrange a safe isolated test using a verified, appropriately sanitized data snapshot; do not copy production secrets or use production credentials in the local rehearsal.

**Production remains unchanged. Do not merge or execute the proposed production ACL migration until all mandatory release gates are closed and explicit approval is obtained.**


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

This demonstrates the local behavior for functions created by `postgres`. It does not alter or resolve the separate `supabase_admin` schema-specific defaults, and it does not establish that all platform-managed function creation paths use the `postgres` role. The `storage` schema's explicit client-role defaults remain as configured and require their own function-by-function review if they are in scope.

No production default privileges or function ACLs were changed. The test used transaction rollback; it was not a persistent migration rehearsal.

**Gate status:** local technical behavior for a global `postgres` creator-default revoke is verified. Production rollout remains blocked pending review of required function allowlists, Supabase-managed creator paths, the reserved `supabase_admin` boundary, fresh backup/recovery verification, and explicit production approval.


## Production postgres-owned function inventory and default ACLs

A read-only catalog inventory was run against production project `vbsfwjrezueougnjbtfe`. It did not expose function bodies or modify database state.

- `public`: one `postgres`-owned function, `rls_auto_enable()`. It is `SECURITY DEFINER` and its current ACL grants EXECUTE to `PUBLIC`, `anon`, `authenticated`, and `service_role`. This remains the direct application-facing function targeted by the proposed migration.
- `extensions`: 49 `postgres`-owned functions; none are `SECURITY DEFINER`. Forty-eight have an explicit `PUBLIC EXECUTE` ACL; `pg_stat_statements_reset(...)` does not. These are existing extension-function ACLs and are not changed by a default-privilege alteration. Do not bulk-revoke them in this release without a separate dependency review.
- Production `postgres` function defaults currently include schema-specific entries for `public` and `storage`. The `public` entry grants EXECUTE to `postgres`, `anon`, `authenticated`, and `service_role`; the `storage` entry has the same client-role grants. No global `postgres` function-default row was present in the catalog query, so PostgreSQL's built-in global default PUBLIC EXECUTE remains effective unless explicitly revoked.
- The proposed global revoke affects future functions created by `postgres`; it does not change existing function ACLs. The accompanying `public` schema-specific revokes remove future client-role defaults in `public`. The `storage` schema-specific grants remain unchanged.

### Updated proposed migration scope

The proposal now includes `ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`, plus postflight assertions that the global PUBLIC grant and `public` schema-specific client-role function defaults are absent. The rollback restores the former global PUBLIC default explicitly. This is still a proposal on the remediation branch, not a production change.

The separate `supabase_admin` default-privilege boundary remains unresolved and is not modified. Platform-created functions owned by `supabase_admin` may still receive the reserved schema-specific defaults. A function-by-function review of extension APIs or `storage` functions is outside this release's scope.


## Combined global and public-schema function-default rehearsal

A rollback-only consistency test applied both of the proposed `postgres` creator-default changes in the isolated rehearsal database:

- Global: `ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`.
- Schema-specific: revoke EXECUTE from `anon`, `authenticated`, and `service_role` for future functions in `public`.

Two new functions were created, one in `public` and one in a separate temporary schema. Both stored only `{postgres=X/postgres}`; `anon`, `authenticated`, and `service_role` all failed effective EXECUTE checks. The pre-existing `storage` schema defaults remained unchanged, including EXECUTE for `anon`, `authenticated`, and `service_role`. The transaction rolled back; both functions and the temporary schema were removed, and the global default was restored.

This closes the local behavioral test for the combined `postgres` global and `public` schema-specific function defaults. It does not prove coverage of all Supabase-managed function creation paths or resolve `supabase_admin`-owned defaults. The earlier exploratory `anon=true` result remains documented as a non-reproduced discrepancy.

**Gate status:** combined default-privilege behavior verified locally. A persistent end-to-end rehearsal of the complete ACL migration and its rollback on a fresh disposable database is still required. Production remains unchanged.
