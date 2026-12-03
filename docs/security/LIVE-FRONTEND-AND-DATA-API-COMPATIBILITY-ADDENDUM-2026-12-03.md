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
