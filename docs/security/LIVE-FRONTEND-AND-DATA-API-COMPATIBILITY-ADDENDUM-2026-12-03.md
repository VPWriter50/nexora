# NEXORA Live Frontend and Data API Compatibility Addendum — 2026-12-03

## Scope

This addendum records read-only release-gate checks performed against the live Cloudflare Pages deployment and the production Supabase Data API. No production database, API, deployment, grant, policy, function, or scheduler changes were made.

## Deployment parity

The live asset at `https://nexora-60v.pages.dev/` was downloaded and compared byte-for-byte with `https://raw.githubusercontent.com/VPWriter50/nexora/main/index.html`.

- Result: PASS — byte-for-byte identical.
- SHA-256 for both files: `f2e6093b04dee6db7dd1a551953b74033129f7500509bc9cf929251d1ca671a5`.
- Reviewed GitHub `main:index.html` blob at time of source review: `f4493a6e3205c9f4625850ac38b8f453d56ac223`.

## Live Data API compatibility baseline

The exact four GET requests issued by the deployed frontend were repeated from the user's terminal using the publishable key extracted locally from the deployed HTML. The key was not printed or included in this report.

| Public table | HTTP result | Returned rows |
|---|---:|---:|
| `ecosystems` | 200 | 427 |
| `ecosystem_metrics_snapshots` | 200 | 1,000 |
| `tokens` | 200 | 105 |
| `token_market_snapshots` | 200 | 500 |

Result: PASS for the current production grants and current deployed frontend request contract.

The four requests select exactly the columns documented in the production least-privilege plan. This baseline test does **not** prove that PostgREST will accept those same requests after the proposed column-level ACL restrictions. A PostgREST-level restricted-grant rehearsal remains a release gate.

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

The deployment parity and current live Data API baseline gates are closed. The following gates remain open:

1. Demonstrate the exact four requests through PostgREST after applying the restricted ACL plan in an isolated local rehearsal. PostgreSQL privilege checks alone are not equivalent to an HTTP/PostgREST test.
2. Resolve or formally accept the known future-object privilege residuals: Supabase-reserved `supabase_admin` default privileges and PostgreSQL's implicit global PUBLIC EXECUTE default for newly created functions.
3. Confirm a fresh, verified production recovery checkpoint immediately before any rollout.
4. Present the final exact migration, hash, scope, rollback, and observed residual risks for explicit production approval.

**Production remains unchanged. Do not merge or execute the proposed production ACL migration until all release gates are closed and explicit approval is obtained.**
