# NEXORA Markets Integration Contract and Access Decision — 2026-12-05

Status: **BLOCKED for direct browser integration** pending product-access and provider-rights decisions.
Scope: read-only production inspection plus feature-branch documentation. No production permission, schema, ingestion, secret, or deployment changes.

## Decision

Do not connect market snapshots or the provider-comparison views directly from the browser today.

The market data exists, but the current Supabase grants and provider-use notes do not authorize the proposed public-client integration:

- `token_market_snapshots`: SELECT is available to `service_role` only. It is not granted to `anon` or `authenticated`.
- `v_token_market_provider_comparison`: SELECT is available to `service_role` only.
- `v_market_data_reconciliation`: SELECT is available to `service_role` only.
- Both market views are configured with `security_invoker=true`; this is a positive view-security property, but it does not create grants for client roles.
- The underlying snapshot table has an RLS SELECT policy for `anon` with predicate `true`, but no SELECT grant for `anon` or `authenticated`. An RLS policy is not a substitute for SQL privileges.
- `tokens` and `ecosystems` have anon SELECT grants; the inspected authenticated role does not have SELECT on `tokens`.

**Never place the Supabase service-role key in the browser.** Do not solve this by granting public SELECT on raw snapshots or by changing RLS from the client.

## Provider-rights review from the live provider registry

| Provider | Current registry status | Integration consequence |
|---|---|---|
| CoinGecko | Active; free Demo key is marked non-commercial; attribution required | Not approved for a commercial public product on the current Demo terms. Public display requires prominent linked attribution; commercial plan and redistribution rights need confirmation. |
| CoinMarketCap | Active; Basic API key configured; commercial/redistribution status pending confirmation | Do not assume public commercial display or redistribution is permitted. Confirm account-specific terms and permitted use first. |
| DEX Screener | Inactive due competitor/product restriction pending written permission or revised licence | Do not use its snapshots in NEXORA product surfaces unless permission is obtained. |
| DefiLlama | Active; documented free endpoints; rate limits and availability apply | Separate product and attribution/usage review still required before exposing any particular dataset. |

Current stored market snapshot inventory at inspection:
- CoinGecko: 2,100 rows; latest observation 2026-12-05 00:15 UTC.
- CoinMarketCap: 974 rows; latest observation 2026-12-05 00:17 UTC.

These are ingestion counts, not proof of complete market coverage, valid current pricing, or permission to display/redistribute.

## Verified view contracts

### `v_token_market_provider_comparison`
- One row per token represented in the latest CoinMarketCap/CoinGecko observations.
- Exposes token identity, provider prices, market caps, 24h volumes, 24h price changes, provider observation timestamps, provider-to-provider percentage differences and observation gap seconds.
- Latest row per provider is selected by `observed_at DESC, created_at DESC`.
- Does not itself establish provider freshness acceptability or licensing.

### `v_market_data_reconciliation`
- Compares the same two providers.
- Adds a reconciliation status:
  - `no_market_data`
  - `missing_coinmarketcap`
  - `missing_coingecko`
  - `timestamps_not_aligned`
  - `zero_price_uncomparable`
  - `review_price_deviation_over_3pct`
  - `within_initial_3pct_review_band`
- Its 3% band is explicitly an initial review threshold, not a verified market-truth decision or investment signal.
- Timestamp alignment is limited to 15 minutes in the view logic.

### `token_market_snapshots`
Contains provider/token IDs, price, market cap, 24h volume, price change, supply observations, observed timestamp, creation timestamp and raw JSON payload. Do not expose `raw_payload` as a public API field.

## Approved frontend contract once permissions are resolved

The frontend should consume a narrowly scoped, server-mediated response—not raw snapshots and never service-role credentials.

Suggested response fields:
- Stable token ID, name and symbol.
- Approved provider identifier and attribution label/link.
- Approved metric fields only (price, market cap, volume, 24h change), where the provider agreement permits them.
- Provider observation timestamp and calculated age.
- Explicit freshness state: `fresh`, `delayed`, `stale`, `missing`, or `withheld`.
- Reconciliation status and comparison values only if both source licences permit comparative display.
- Source/methodology disclosure and last successful refresh timestamp.

Required UI states:
- Loading.
- No market observations.
- Provider withheld / permissions pending.
- One provider available.
- Providers not time-aligned.
- Stale observations.
- Partial provider failure.
- Reconciliation requires review.
- Request/access failure.

Do not show a single unqualified “live price” when the record is a delayed snapshot. Always label USD and observation time. Do not present reconciliation output as investment advice or as proof that either provider is correct.

## Safe implementation route

1. Obtain written/account-specific confirmation of commercial display, caching and redistribution rights for each provider used in the public product.
2. Decide which provider(s) are actually approved. Exclude providers whose terms do not permit the intended product use.
3. Have an authorized project owner review and approve any server-side access design. A narrowly scoped Edge Function may be appropriate after rights approval; it must authenticate/authorize requests, select only approved columns, enforce rate limits, and never return raw payloads or secrets.
4. Review Edge Function secrets, access logs, RLS/grants, response schema and failure behavior before deployment.
5. Only after explicit approval, implement and test the frontend against the approved response contract.
6. Keep the existing safe withheld-data state until all gates pass.

## Verification record

Read-only SQL confirmed:
- Both comparison/reconciliation views use `security_invoker=true`.
- The market snapshot table and both market views have no SELECT privilege for `anon` or `authenticated`.
- `service_role` has SELECT on those objects.
- `anon` has SELECT on `tokens` and `ecosystems`.
- Market snapshot RLS policy alone does not enable browser access.
- Provider registry records the current rights caveats listed above.

## Explicit non-actions

No grants, policies, views, tables, Edge Functions, secrets, provider settings, or ingestion schedules were changed. No browser integration was attempted because it would either fail on current grants or require an unapproved access change. Production and Cloudflare deployment remain untouched.
