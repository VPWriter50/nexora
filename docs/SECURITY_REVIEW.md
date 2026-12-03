# NEXORA security review

## Current observed baseline

- Public schema contains 23 tables; RLS is enabled on all 23.
- Four anonymous SELECT policies exist for `ecosystems`, `ecosystem_metrics_snapshots`, `tokens` and `token_market_snapshots`.
- A fresh read-only privilege audit confirms both `anon` and `authenticated` have grants on all 23 public tables, including all seven table privileges: `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES` and `TRIGGER`. RLS is an independent row-level control; these broad grants are a concrete least-privilege gap and should be reduced before public release.
- `public.rls_auto_enable()` is SECURITY DEFINER and currently has EXECUTE granted to PUBLIC/anon/authenticated. It is an event-trigger function that enables RLS on newly created public tables. Preserve the `ensure_rls` event trigger while removing unnecessary API execution rights.
- The currently deployed ingestion functions use the service-role key on the server and have gateway JWT verification enabled. The feature-branch versions add an independent `role=service_role` claim check; that code is not deployed yet.
- Scheduled jobs call the functions using a Vault-held bearer/apikey value. Do not rotate or replace it without validating the deployed scheduler path.

## Required controls before wider release

1. Keep service-role and provider API keys exclusively in server-side secrets.
2. Keep `verify_jwt=true` for scheduled ingestion functions.
3. The feature-branch function source adds an independent JWT role claim check. Before deployment, verify the deployed scheduler JWT claim and test both authorized and unauthorized calls. A dedicated scheduler credential may provide additional defense in depth; do not reuse a publishable key.
4. Make the scheduled job send the dedicated credential in a custom header; preserve the current Authorization/apikey path until its token format is verified.
5. Revoke unnecessary Data API grants from `anon` and `authenticated`; grant only required SELECT privileges for intended public datasets.
6. Restrict the RLS event-trigger helper from API roles and verify a newly created test table still receives RLS.
7. The feature branch proposes explicit admin/analyst/reviewer access through a trusted private role table, not user metadata. The SQL remains unapplied; verify all role grants, reviewer write exceptions and publication filters before enabling.
8. Validate URL, payload shape, numeric ranges, timestamps and provider identity before ingestion.
9. Avoid returning internal exception details or secrets in public function responses; log a request/run identifier instead.
10. Add rate limits and bounded provider retries with backoff.

## Change safety

The SQL in `supabase/proposed/security-hardening.sql` is a review artifact only. It has not been applied to production. It must be tested against a restored database and reviewed against current table grants, policies, sequences, default privileges and event-trigger behavior before execution.


## Additional review findings (2 December 2026)

- The proposed public project policy has been tightened: only `verified`, `corroborated` or `confirmed` project confidence levels are visible. Founder, project-ecosystem, funding-round and funding-investor relationships inherit the parent project's visibility. The current live dataset contains no project in those confidence states, so public project/funding views will be empty until a staff review promotes records.
- The provider-intelligence proposal now requires a country scope, five current evidence categories, a review timestamp within 90 days, and (for authenticated review actions) a reviewer identity matching `auth.uid()`. Evidence check timestamps are stamped by the database on insert.
- The provider migration seeds the 44 directory entries as unpublished/unverified drafts. None is exposed publicly until evidence review and publication.


## Additional Edge Function hardening (3 December 2026)

- The Sourcify contract lookup now rejects request bodies larger than 4 KiB before JSON parsing and streams the upstream response with a 2 MiB cap, rather than allocating an unbounded response buffer.
- The lookup rejects unexpected upstream redirects, validates response chain/address identity, and keeps its in-memory rate-limit map below a hard 10,000-key ceiling. Its per-user 8-request/minute limiter is still isolate-local and best-effort: Edge scaling/restarts can reset or distribute that state. A durable shared limiter (for example, a database-backed atomic counter or gateway-level control) remains necessary before treating the limit as a global abuse-prevention guarantee.
- Regression checks assert the request/response byte limits, redirect behavior and rate-limit memory cap. These are branch-only checks; no Edge Function has been deployed.


## Additional SQL guard review — 3 December 2026

- The reviewer-only field-boundary trigger now explicitly permits trusted PostgreSQL `service_role` updates before evaluating authenticated user roles. This preserves server-side ingestion writes while retaining the reviewer-only column restrictions for browser-authenticated users.
- The disposable SQL assertions now exercise a `service_role` update against a reviewer-guarded evidence row, in addition to reviewer denial and reviewer-plus-analyst precedence tests.
- The security-hardening migration clarifies that the schema-specific `supabase_admin` default-function ACL revocation does not cancel PostgreSQL's global `PUBLIC EXECUTE` default. Its global defaults are intentionally not altered because that owner may create Supabase-managed functions outside `public`. Future `supabase_admin`-owned public functions require explicit per-function ACL review. The global function default is changed only for the observed application owner, `postgres`.
- These are proposed branch changes and fixture assertions only; they have not been applied to production.
