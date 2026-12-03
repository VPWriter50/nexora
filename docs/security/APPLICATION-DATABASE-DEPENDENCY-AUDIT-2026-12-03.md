# NEXORA Application-to-Database Dependency Audit
Date: 3 December 2026
Repository: `VPWriter50/nexora`
Audited branch: `security/remediation-public-data-boundary`
Supabase project: `vbsfwjrezueougnjbtfe`

## Scope and safety

This is a read-only compatibility audit of the repository's static browser application, its Supabase Data API usage, the repository's Edge Function sources, and the currently deployed Edge Functions. The live schema facts below are taken from the read-only production inventory recorded in `docs/security/LIVE-SCHEMA-PRIVILEGE-INVENTORY-2026-12-03.md` and the Supabase Edge Function management response.

No SQL, grants, RLS policies, database objects, Edge Functions, secrets, schedules, or production settings were changed. This document is not executable SQL. The existing draft PR remains open and unmerged.

## Executive findings

1. The deployed Supabase project currently has only two active Edge Functions: `sync-coingecko-markets` and `sync-defillama-chains`, both version 4 with `verify_jwt=true`.
2. Both deployed function bodies instantiate a Supabase client with `SUPABASE_SERVICE_ROLE_KEY` and perform privileged writes. Neither deployed body contains the service-role JWT-claim check that exists in the current Git branch versions. Gateway JWT verification alone should not be treated as a service-role-only authorization rule. **High-priority security blocker:** restrict invocation to the intended scheduler/service identity and verify that behavior before any permission reduction or public rollout.
3. The Git branch contains three additional Edge Function projects—`lookup-verified-contract`, `evaluate-alerts`, and `ingest-public-intelligence`—but none is in the deployed function list. The browser calls `lookup-verified-contract`; that feature therefore has no matching deployed function at audit time. The candidate collector and alert evaluator are branch-only, not live.
4. The static browser application directly queries Supabase using a publishable key. This is an expected public-client pattern only when the database grants and RLS policies exactly match the intended public and per-user access model. The homepage's core token/ecosystem reads align with the four current anonymous SELECT policies, but its additional sentiment and project reads do not.
5. Multiple authenticated pages depend on schema objects and the `nexora_my_roles()` RPC that are only defined in proposed SQL or branch code. They are not present in the current live schema inventory. The Auth inventory also had no users or identities. These pages are not production-compatible yet.
6. The dependency map is sufficient to prevent blindly revoking current grants, but not sufficient to generate executable ACL/RLS migration SQL. We still need a verified field-by-field public allowlist, per-user policy tests using real Auth identities, and explicit deployment decisions for the branch-only functions.

## Live deployment facts

### Edge Functions

| Function | Live status | Live version | JWT gateway verification | Service-role client in body | Branch source |
|---|---|---:|---|---|---|
| `sync-coingecko-markets` | ACTIVE | 4 | true | Yes | Present |
| `sync-defillama-chains` | ACTIVE | 4 | true | Yes | Present |
| `lookup-verified-contract` | Not deployed | — | — | No; forwards caller token to Supabase client | Present |
| `evaluate-alerts` | Not deployed | — | — | Yes | Present |
| `ingest-public-intelligence` | Not deployed | — | — | Yes | Present |

The two deployed function bodies were retrieved from Supabase, not inferred from repository source. The live function hashes were:
- CoinGecko: `59d96e8ab22ebe8ff40008586ba8090d6bdbd2e65b04c1b1153dd75ea53de6cb`
- DefiLlama: `2a558f17c85ea94060e5a9ac8b822606953d9effab369f71765c849105ec6763`

The repository branch versions of the two sync functions include `hasServiceRoleClaim(req)` and return HTTP 403 unless the verified bearer JWT has `role === "service_role"`. The retrieved live bodies do not include that check. Do not assume the branch guard is deployed. The branch guard itself is a source-level control; any deployment must still be tested end-to-end with a service-role scheduler identity and ordinary/anonymous callers.

### Live database boundary

The current live inventory has 23 public tables:
`campaigns`, `data_providers`, `ecosystem_metrics_snapshots`, `ecosystems`, `evidence`, `founders`, `funding_investors`, `funding_rounds`, `ingestion_records`, `ingestion_runs`, `investors`, `narratives`, `project_ecosystems`, `project_founders`, `project_metrics_snapshots`, `project_narratives`, `project_updates`, `projects`, `research_reports`, `research_sources`, `token_market_snapshots`, `token_unlocks`, `tokens`.

RLS is enabled on all 23. The only current permissive anonymous SELECT policies are on:
- `tokens`
- `ecosystems`
- `token_market_snapshots`
- `ecosystem_metrics_snapshots`

The remaining 19 tables have RLS enabled but no policies. Although the current table grants are broad, those no-policy tables return no rows to ordinary API roles under RLS. TRUNCATE and other table privileges are separate from RLS and remain a distinct security concern documented in the live privilege inventory.

The live inventory found no `nexora_private` schema and only one public function, `rls_auto_enable()`. It did not find `nexora_my_roles()`.

The current live schema does **not** include these objects referenced by browser pages or branch-only functionality:
- `market_sentiment_snapshots`
- `funding_programmes`
- `funding_opportunity_rounds`
- `provider_directory`
- `provider_evidence`
- `provider_review_events`
- `watchlists`
- `alert_rules`
- `alert_notifications`
- RPC `nexora_my_roles()`

These are dependencies of proposed SQL or unmerged branch functionality, not evidence that the objects are live. Confirm the latest live schema again immediately before any migration rehearsal.

## Browser dependency map

All listed pages use the public publishable key in browser code. No service-role key was found in the inspected browser code.

| Browser page/module | Reads | Writes / RPC / function calls | Compatibility assessment |
|---|---|---|---|
| `web/index.html` | `tokens`, `ecosystems`, `token_market_snapshots`, `ecosystem_metrics_snapshots`, `projects`, `market_sentiment_snapshots` | None | Four core datasets match current anonymous SELECT policies. `projects` has no current anonymous SELECT policy and therefore cannot provide public rows. `market_sentiment_snapshots` is absent from live schema and its query will fail. |
| `web/research.html` | `projects`, `research_sources`, `evidence`, `research_reports`, `campaigns` | Inserts sources/evidence/reports/campaigns; updates evidence verification, report publication and campaign confidence; Auth OTP; RPC `nexora_my_roles` | Depends on staff role registry/RPC and proposed policies not present live. No Auth users/identities were present in the prior live audit. Not ready for production use. |
| `web/portfolio.html` | `projects`, `tokens`, `funding_rounds`, `investors`, `token_unlocks` | Inserts projects, funding rounds, investors and token unlocks; Auth OTP; RPC `nexora_my_roles` | Several tables exist but are not publicly readable; staff authorization and write policies depend on un-applied proposal. |
| `web/watchlists.html` | `watchlists`, `alert_rules`, `alert_notifications`, `projects`, `tokens` | Inserts/deletes watchlists; inserts alert rules; updates notification read state; Auth OTP | Three workspace tables are absent live; proposed owner-scoped RLS is not applied. Do not expose until per-user isolation is tested. |
| `web/ingestion.html` | `data_providers`, `ingestion_runs`, `ingestion_records`, `projects`, `tokens`, `funding_programmes`, `funding_opportunity_rounds` | Inserts/updates funding programmes and rounds; updates ingestion candidate state; Auth OTP; RPC `nexora_my_roles` | Existing ingestion tables exist; funding programme tables and role RPC do not. Staff writes are not compatible with current live access model. |
| `web/provider-review.html` | `tokens`, `ingestion_records`, `data_providers`, `ingestion_runs`, `provider_directory`, `provider_evidence`, `provider_review_events` | Inserts/updates provider directory/evidence/review events; RPC `nexora_my_roles`; Auth OTP | Three provider-review tables and role RPC are absent live. This is a proposed, un-applied staff feature. |
| `web/contracts.html` | Supabase Auth session | Invokes `lookup-verified-contract` | The invoked function is not deployed in the live project. Feature will fail until a separately reviewed deployment exists. |
| `web/crypto-tools.mjs` | `provider_directory`, `tokens`, `token_market_snapshots` | None | Public provider directory table is absent live. Token/market reads are compatible with the existing anonymous read policies. |
| `web/market-comparison.mjs`, `web/proxy-intelligence.mjs` | No direct Supabase calls detected in these files | No direct Supabase RPC/function calls detected | These modules use other data paths; review their external endpoints/terms separately. |

### Important query/authorization details

- `web/index.html` requests a limited set of columns rather than `select('*')` for its primary public market views. That is helpful for minimizing payload, but it does not replace database column-level privileges.
- `web/index.html` also requests `projects`; the current live anonymous policy list does not include it. Do not solve this by broadly granting public access to the entire mixed-purpose projects table. Use the approved public projection/publication design.
- `web/research.html`, `web/portfolio.html`, `web/ingestion.html`, and `web/provider-review.html` call `nexora_my_roles()`. A UI-side role check is not an authorization boundary. Every write must be independently constrained by database policies or narrowly scoped server-side operations.
- `web/watchlists.html` includes the session user's ID in inserted rows, but client-supplied `user_id` is not trustworthy. The database must enforce `auth.uid() = user_id` for every operation and prevent ownership reassignment.
- `web/ingestion.html` and `web/provider-review.html` select broad internal payloads and review metadata. Those must remain staff-only; do not make their base tables anonymously readable to support public discovery pages.
- The branch's `evaluate-alerts` function reads alert rules, token market snapshots, token unlocks and ingestion records, then writes alert notifications using the service-role key. It is not deployed and must not be treated as an active notification service.
- The branch's `ingest-public-intelligence` function writes ingestion runs/records and sentiment snapshots and updates provider rows using the service-role key. It is not deployed; it also depends on `market_sentiment_snapshots`, which is absent from the live schema inventory.

## Recommended remediation order (no changes performed)

1. **Resolve live Edge Function invocation authorization first.** Establish the actual intended scheduler identity and invocation path. Test that anonymous and ordinary authenticated callers receive 403, while the intended scheduler succeeds. Do not rely on `verify_jwt=true` alone to mean service-role-only.
2. **Freeze the live API contract.** Decide which public homepage features are actually required now. The four existing public datasets are the only confirmed anonymous read surfaces. Decide whether projects should be published via a dedicated safe view or a narrow table projection; do not grant the full mixed-purpose projects table by default.
3. **Reconcile missing objects.** Either defer the pages that depend on the nine absent tables/RPC or rehearse their proposed migrations in an isolated restore. Never treat proposed SQL as already deployed.
4. **Provision Auth and role bootstrap only in a controlled staging environment.** Create real test identities for admin, analyst, reviewer, ordinary authenticated user, and anonymous visitor. Verify role separation and cross-user isolation before applying any staff/workspace policy.
5. **Review function deployment as a separate change.** `lookup-verified-contract`, `evaluate-alerts`, and `ingest-public-intelligence` each need independent source review, secrets/configuration review, gateway settings, authorization tests, and rollback plan. Do not deploy them as part of an ACL migration.
6. **Only then prepare a consolidated migration script.** It must preserve service-role ingestion operations, the existing `ensure_rls` event trigger and `rls_auto_enable()`, and the precise public/private field boundaries. Rehearse on a verified isolated restore and compare every browser query against the resulting role matrix.

## Remaining limitations

- The browser source audit covered all application HTML pages and JavaScript modules listed in the audited branch tree. It did not run a live browser session or exercise authenticated workflows because no test Auth identities exist.
- The live Edge Function source was retrieved for the two deployed functions. There are no deployed source bodies for the three branch-only functions.
- The live database inventory was previously performed read-only; it should be refreshed before any implementation because schema state may change.
- Provider terms, external API quotas, and source redistribution rights are outside this application/DB dependency audit and remain separate release gates.

## Source files inspected

- `web/index.html`
- `web/research.html`
- `web/ingestion.html`
- `web/provider-review.html`
- `web/watchlists.html`
- `web/contracts.html`
- `web/portfolio.html`
- `web/crypto-tools.mjs`
- `web/market-comparison.mjs`
- `web/proxy-intelligence.mjs`
- `supabase/functions/sync-coingecko-markets/index.ts`
- `supabase/functions/sync-defillama-chains/index.ts`
- `supabase/functions/lookup-verified-contract/index.ts`
- `supabase/functions/evaluate-alerts/index.ts`
- `supabase/functions/ingest-public-intelligence/index.ts`
- `docs/ACCESS_MODEL.md`
- `README.md`
- The live schema/privilege inventory dated 3 December 2026

## Status

**Audit completed; implementation blocked pending explicit security and compatibility decisions.** No production changes were made.
