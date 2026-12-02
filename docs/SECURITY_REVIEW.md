# NEXORA security review

## Current observed baseline

- Public schema contains 23 tables; RLS is enabled on all 23.
- Four anonymous SELECT policies exist for `ecosystems`, `ecosystem_metrics_snapshots`, `tokens` and `token_market_snapshots`.
- Broad table privileges are currently granted to `anon` and `authenticated`. RLS is an independent row-level control; broad grants should still be reduced.
- `public.rls_auto_enable()` is SECURITY DEFINER and currently has EXECUTE granted to PUBLIC/anon/authenticated. It is an event-trigger function that enables RLS on newly created public tables. Preserve the `ensure_rls` event trigger while removing unnecessary API execution rights.
- Both ingestion functions use the service-role key on the server and have JWT verification enabled. Their inspected handlers currently do not perform a separate application-level scheduler/admin authorization check.
- Scheduled jobs call the functions using a Vault-held bearer/apikey value. Do not rotate or replace it without validating the deployed scheduler path.

## Required controls before wider release

1. Keep service-role and provider API keys exclusively in server-side secrets.
2. Keep `verify_jwt=true` for scheduled ingestion functions.
3. Add an independent scheduler credential check, using a dedicated secret stored in Supabase Edge Function secrets and Supabase Vault. Do not reuse a publishable key.
4. Make the scheduled job send the dedicated credential in a custom header; preserve the current Authorization/apikey path until its token format is verified.
5. Revoke unnecessary Data API grants from `anon` and `authenticated`; grant only required SELECT privileges for intended public datasets.
6. Restrict the RLS event-trigger helper from API roles and verify a newly created test table still receives RLS.
7. Add explicit role-based access for research writes. Authorization must use a trusted role table or app metadata controlled by administrators, not user metadata.
8. Validate URL, payload shape, numeric ranges, timestamps and provider identity before ingestion.
9. Avoid returning internal exception details or secrets in public function responses; log a request/run identifier instead.
10. Add rate limits and bounded provider retries with backoff.

## Change safety

The SQL in `supabase/proposed/security-hardening.sql` is a review artifact only. It has not been applied to production. It must be tested against a restored database and reviewed against current table grants, policies, sequences, default privileges and event-trigger behavior before execution.
