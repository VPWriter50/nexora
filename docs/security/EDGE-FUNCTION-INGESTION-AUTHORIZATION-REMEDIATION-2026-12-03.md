# NEXORA Edge Function ingestion authorization review

**Date:** 3 December 2026  
**Project:** `vbsfwjrezueougnjbtfe`  
**Status:** Production read-only review complete; minimal deployment candidates prepared; not deployed.

## Executive result

The scheduler credential is a valid Supabase JWT whose decoded role claim is `service_role`. Both scheduled jobs are active, both have `verify_jwt=true`, and both completed their latest ingestion runs successfully. This confirms the intended scheduler path.

However, gateway `verify_jwt=true` validates that a JWT is valid; it does not by itself restrict the caller to the `service_role` claim. The deployed handlers do not independently enforce that role before using the server-side service-role key. Therefore, a caller with any otherwise-valid JWT accepted by the gateway may reach the handler, including an ordinary authenticated or anonymous-role JWT if presented in a valid request. The service-role writes inside the function make this an authorization-boundary defect. The scheduler's use of a service-role JWT does not, by itself, prevent other valid JWT holders from invoking the endpoint.

No unauthenticated/no-token bypass was established: both functions retain gateway JWT verification. No malicious invocation was observed in the available 7-day gateway log search, but absence of observed requests is not proof of exploitability or non-exploitability.

## Live function configuration

| Function | Status | Deployed version | Gateway JWT verification |
|---|---|---:|---|
| `sync-coingecko-markets` | ACTIVE | 4 | true |
| `sync-defillama-chains` | ACTIVE | 4 | true |

The deployed source for both functions accepts POST, creates a Supabase client using `SUPABASE_SERVICE_ROLE_KEY`, and does not check the incoming JWT role before beginning privileged work.

## Scheduler and credential findings

Two active `pg_cron` jobs were found:

- `nexora-defillama-daily` — daily at 00:00 UTC.
- `nexora-coingecko-daily` — daily at 00:15 UTC.

Both use `pg_net.http_post` and read `nexora_project_url` and `nexora_scheduler_auth` from Vault. The scheduler secret is never included in this report. Safe metadata checks established that it is present and its decoded JWT claims include `iss=supabase` and `role=service_role`. No token value or signature was retrieved or recorded.

## Latest ingestion results

The 3 December 2026 runs completed successfully:

| Provider | Status | Discovered | Processed | Failed |
|---|---|---:|---:|---:|
| DefiLlama | completed | 426 | 426 | 0 |
| CoinGecko | completed | 100 | 100 | 0 |

The prior daily runs from 27 November through 2 December also show completed ingestion records with zero failures.

### pg_net response timeout observation

The two latest `net._http_response` rows show a 5,000 ms timeout. This is a client-side response wait timeout in the `pg_net` request record, not proof that the ingestion failed: corresponding `ingestion_runs` records completed successfully with all records processed. Do not change cron schedules or request timeouts as part of the authorization fix. Investigate response timing separately if it recurs.

## Minimal patch candidates prepared

Two new candidate files were added without replacing the current repository function source:

- `supabase/deployment-candidates/2026-12-03/sync-coingecko-markets/index.ts`
- `supabase/deployment-candidates/2026-12-03/sync-defillama-chains/index.ts`

Each candidate is based on the exact currently deployed `index.ts` body, with only:
1. A helper that extracts the `role` claim from the bearer JWT.
2. A 403 response for any role other than `service_role`, before reading secrets or performing privileged work.

The candidates retain the deployed function's existing ingestion logic, request methods, CORS behavior, and dependencies. The bearer parser was corrected to recognize standard whitespace after `Bearer`. Both candidate sources were re-fetched from GitHub after correction.

The claim check is safe only while gateway JWT signature verification remains enabled. **Do not set `verify_jwt=false`.** The handler decodes the claim; it does not independently verify the signature.

## Required pre-deployment validation

1. Run Deno formatting and type/syntax validation against each candidate.
2. Test request handling with:
   - missing/malformed bearer token — gateway rejection;
   - valid anon-role JWT — handler returns 403;
   - valid authenticated-role JWT — handler returns 403;
   - valid service-role scheduler JWT — handler passes the role gate.
3. Confirm OPTIONS remains a CORS preflight only and does not run ingestion.
4. Confirm non-POST requests return 405.
5. Confirm the candidate still uses the existing server-side service-role environment variable and does not return secrets.
6. Deploy one function at a time with `verify_jwt=true`; immediately check function version, logs, and a scheduled or controlled service-role invocation.
7. Confirm the next ingestion record completes with expected row counts and zero failures.
8. Retain the previous deployed source as rollback artifact. If the candidate fails, redeploy the previous exact source with JWT verification still enabled.

## Production decision

The candidate files are prepared, but neither function has been deployed. The current production functions remain unchanged. A production deployment should occur only after candidate validation and explicit approval of the two function deployments. Do not combine this change with ACL/RLS remediation, scheduler timeout changes, or other application changes.


## Deployment execution update — 3 December 2026

Following explicit owner approval, both candidates were deployed to the existing production project one at a time:

| Function | Previous version | Deployed version | Status | verify_jwt |
|---|---:|---:|---|---|
| `sync-coingecko-markets` | 4 | 5 | ACTIVE | true |
| `sync-defillama-chains` | 4 | 5 | ACTIVE | true |

The deployed source sizes and SHA-256 values reported by Supabase:

- CoinGecko: 11,909 bytes; `d738aaf60f99443f67149e338614099109583fbae366cb61801c39c32c489c2b`
- DefiLlama: 7,389 bytes; `3cdaaca5be1a6affaf1c3cf88e54f84fd8934de11068aeda02a57062a5f848db`

The function metadata was re-read after each deployment and confirmed ACTIVE at version 5 with JWT verification enabled.

### Validation caveat

A GitHub Actions Deno validation workflow was added. Its first run failed at `deno fmt --check` because the candidates were not Deno-formatted; the type-check step was skipped by the workflow's fail-fast behavior. The workflow was then revised to run `deno check` independently of formatting. That revised run has not yet returned a result at the time of this update. Therefore, do not mark Deno type validation complete.

No controlled valid-anon/authenticated JWT invocation test has been performed yet. The service-role scheduler JWT is the intended allowed caller; the next scheduled ingestion must be checked after deployment to confirm the role gate accepts it and the ingestion completes. The previous scheduled run predates version 5.

No rollback was required. No database schema, ACL, RLS, Vault secret, cron schedule, or application data change was made as part of deployment.


### Post-deployment service-role invocation verification

A controlled invocation was sent to each version 5 function using the existing Vault-backed scheduler JWT. The JWT value was used inside the database request and was not returned or logged in this report.

| Function | HTTP status | Function result | Records processed | Failures |
|---|---:|---|---:|---:|
| CoinGecko | 200 | success | 100 | 0 |
| DefiLlama | 200 | success | 426 | 0 |

Both corresponding `ingestion_runs` rows were then queried directly and showed `completed`, the expected discovered/processed counts, zero failures, and `error_details IS NULL`. This proves the new role guard accepts the intended service-role scheduler credential and that both ingestion pipelines still complete after deployment.

The controlled request created normal ingestion-run records and refreshed the same market/ecosystem datasets as the scheduled jobs. No schema or security configuration was changed.

### Deno check findings

The Deno 2.9.8 workflow successfully downloaded dependencies and parsed the CoinGecko candidate, but strict `deno check` failed on existing Supabase client database-generic inference in the ingestion queries: the untyped `createClient` calls infer table operations as `never` (e.g. `provider_id`, `upsert`, `insert`, and `update`). The reported errors are in the existing database operations, not in the newly added JWT claim helper. The first workflow run also failed Deno formatting checks; that is style-only.

The workflow was revised to run both candidate checks independently so the same baseline typing issue can be identified in each. Its latest run is pending. This does not invalidate the successful production invocation tests, but strict static type validation remains an outstanding code-quality issue. Do not add broad `@ts-nocheck` suppressions or change database typings as part of this narrow security patch.


### Final CI result

The latest independent Deno 2.9.8 check ran against both candidate files. Both fail strict type checking in their existing Supabase database operations because the untyped client schema generic resolves table operations to `never`. The reported errors concern inserts/upserts/updates and returned row types in the ingestion business logic; no type error was reported in the newly added JWT role-check helper. These are static type errors in the existing candidate bodies, not runtime failures: both deployed functions returned HTTP 200 and completed the controlled ingestion tests above.

A separate end-to-end valid-anon-JWT denial test was not completed. The deployed handler logic returns 403 when the decoded role is not `service_role`, and the platform gateway continues to require a valid JWT. The production service-role path is verified; do not mark the negative role-path test as independently verified.

### Final status

- Both production functions: ACTIVE, version 5.
- Gateway JWT verification: enabled on both.
- Service-role guard: deployed on both.
- CoinGecko service-role invocation: HTTP 200; 100/100 records; 0 failures.
- DefiLlama service-role invocation: HTTP 200; 426/426 records; 0 failures.
- Ingestion rows: completed, no error details.
- Strict Deno type check: failing on existing untyped Supabase client query types.
- Valid anon/authenticated role denial test: pending.
- Database schema, grants, RLS, Vault secrets, cron schedules: unchanged.
