# NEXORA Live Data Integration Audit — 2026-12-06

## Scope and safety

Read-only inspection of Supabase project `vbsfwjrezueougnjbtfe` and its deployed Edge Function inventory. No API key values were read, no provider endpoint was invoked, no Edge Function was deployed, no ingestion was triggered, and no database records or configuration were changed.

This audit describes the live project state at the time of inspection. Counts are observed database counts, not claims about the provider's complete universe.

## Executive summary

NEXORA already has substantial data-provider infrastructure. The next step is not to create a second ingestion system; it is to complete and permission-check the existing adapters, then expose only approved datasets to the product.

| Provider / dataset | Live state | Latest observed result |
|---|---|---|
| Etherscan V2 chain registry | Provider registered active; chainlist sync function active | 55 chains per run; 220 stored snapshots; latest 2026-12-05 00:57 UTC |
| Etherscan account / tx / token endpoints | `ETHERSCAN_API_KEY` reported by founder; no on-chain activity ingestion confirmed in this audit | Not yet verified |
| The Graph Gateway | Provider registered inactive; probe and bounded snapshot functions deployed | 27 raw snapshots across 3 subgraphs; latest 2026-12-04 08:37 UTC |
| The Graph normalized metrics | Existing metric table populated | 54 protocol metric snapshots; latest 2026-12-04 08:36 UTC |
| CoinGecko | Provider registered active; existing market sync function | 2,350 market snapshots across 265 tokens; latest 2026-12-06 00:15 UTC |
| CoinMarketCap | Provider registered active; existing market sync function | 1,174 market snapshots across 200 tokens; latest 2026-12-06 00:17 UTC |
| CoinPaprika | No provider registration or Edge Function found in the audited provider list / function inventory | Not integrated |

## Etherscan: what exists and what is missing

The existing `sync-etherscan-chain-catalog` function reads the public Etherscan API V2 `/v2/chainlist` endpoint. This endpoint does not require the API key, but it is still an Etherscan API service and must be assessed under the current API terms. Its own run metadata explicitly scopes the integration to chain-registry metadata and states that this endpoint does not require an API key. It successfully processed 55 chain records in the latest run.

This does **not** demonstrate that `ETHERSCAN_API_KEY` works, nor that NEXORA currently ingests Ethereum blocks, transactions, account balances, token transfers, contract events, gas prices, or verified contract metadata.

**Critical permission gate:** the current Etherscan API terms (last updated 15 June 2026) restrict commercial use, redistribution, data collection, AI dataset creation/model training, and use to build competing products without prior written permission. NEXORA is a crypto-intelligence platform, so do not assume the Free API tier is usable for its product development or customer-facing service. The configured secret is not approval. Do not call authenticated Etherscan endpoints, create a new adapter that calls them, or add new Etherscan-derived product features until Etherscan provides written permission for NEXORA's exact use case. Existing chain-catalog snapshots are historical state; do not expand or publish them until their use is reviewed.

Recommended next implementation slice (only after written permission; until then use synthetic fixtures and independently licensed chain data):
1. Start with a small, explicitly selected Ethereum-mainnet read-only endpoint set: current block / chain identity, native balance for a configured public test address, transaction receipt for a known public transaction, and ERC-20 token metadata or transfer history for a known contract.
2. Use the Etherscan V2 API key only from a server-side Edge Function. Never put it in browser code, source control, client-visible configuration, or logs.
3. Use a strict request allowlist and low request cap. No arbitrary address scraping, bulk wallet profiling, or broad historical backfill in the first slice.
4. Persist nothing during the first connectivity/schema test. Validate response shapes with local fixtures or a non-persistent test route; only design persistence after legal terms and data model review.
5. Record source URL, chain ID, endpoint, retrieval timestamp, attribution, and provider response/version metadata for any later approved observations.

## The Graph: existing implementation and activation gate

Deployed functions:
- `probe-graph-subgraphs`
- `sync-graph-subgraph-snapshots`

The sync function checks for the `GRAPH_API_KEY` server secret and intentionally refuses to proceed unless the `the_graph_gateway` provider remains inactive (the provider is deliberately held inactive pending separate approval). It targets Uniswap v3 Ethereum, Lido Arbitrum One, and ENS. The probe has also tested Uniswap v4, but the existing provider notes exclude it because of indexing errors.

Current stored data:
- ENS: 9 snapshots; latest observation 2026-12-04 08:37 UTC; no indexing errors in stored snapshots.
- Lido Arbitrum One: 9 snapshots; latest observation 2026-12-04 08:36 UTC; no indexing errors in stored snapshots.
- Uniswap v3 Ethereum: 9 snapshots; latest observation 2026-12-04 08:36 UTC; no indexing errors in stored snapshots.
- Protocol metrics: 54 rows in total.

These are bounded sample snapshots, not complete historical chain datasets, complete protocol coverage, or independent verification. Keep the provider inactive until query-cost limits, subgraph terms, retention, public display, commercial use, and redistribution have been reviewed. Do not add a cron schedule or trigger recurring ingestion as part of this audit.

## Market data: existing coverage and risk

Current observed market snapshots:
- CoinGecko: 2,350 rows across 265 token IDs.
- CoinMarketCap: 1,174 rows across 200 token IDs.
- Combined table total: 3,524 rows (provider counts are separate observations and should not be added as unique assets).

Most recent recorded runs:
- CoinGecko: 250 records discovered and processed, zero failures, 2026-12-06 00:15 UTC.
- CoinMarketCap: 250 records discovered, 200 processed, zero write failures, 50 unmatched or ambiguous, 2026-12-06 00:17 UTC. The run is marked completed with warnings; do not describe the 250 discovered assets as 250 NEXORA-matched assets.

The provider registry itself records CoinGecko Demo as non-commercial exploration/testing and requires commercial rights before public commercial product use. CoinMarketCap notes require account-specific commercial-use and redistribution confirmation. Treat these as separate provider licensing gates; a successful API request does not grant broader rights.

## CoinPaprika decision

**Licence conclusion:** CoinPaprika's current Free plan is personal-use-only. The provider states that commercial use inside a company starts with paid Starter, while showing or redistributing data to customers requires Enterprise licensing / a dedicated agreement. A Free plan is therefore not a permitted data source for NEXORA's intended commercial product, even if the product is initially free to end users. Do not call the live API for NEXORA or persist its responses under the Free plan. Use synthetic fixtures or another source with a compatible licence.

CoinPaprika has not been found in the live provider registry or deployed Edge Function inventory inspected for this audit. Do not create a provider row or ingest its data yet.

Before adding it:
- Recheck the current official Free plan terms, especially whether the intended use is personal/internal development only or permits public/customer-facing use.
- Separate local development fixtures from real provider responses.
- Confirm call limits, caching/retention, attribution, commercial use, and redistribution.
- If terms permit internal development, implement a local-only adapter test that does not write to Supabase or publish values.
- Do not use a Free plan as a commercial production data source unless the provider explicitly permits the intended use.

## Recommended delivery sequence

### P0 — rights and inventory (no schema changes)
- [x] Read-only inventory of current provider registry and deployed functions.
- [x] Read-only audit of recent ingestion runs and stored snapshot counts.
- [ ] Review the exact current plan terms for each proposed public-facing source.
- [ ] Confirm the public product's intended data presentation and user type for each provider.

### P1 — Ethereum read-only capability (no production writes)
- [ ] Inspect Etherscan V2 official endpoint documentation and exact free-tier restrictions.
- [ ] Define one bounded Ethereum-mainnet test fixture set using public addresses / transaction hashes.
- [ ] Implement a provider-neutral EVM adapter with synthetic fixtures only; do not connect Etherscan until written permission is obtained.
- [ ] Validate key presence without ever returning or logging the key.
- [ ] Confirm request limits and failure handling without enabling a recurring job.

### P2 — The Graph (remain inactive)
- [ ] Review current query spend / limits and relevant subgraph terms.
- [ ] Confirm whether existing raw snapshots may be displayed, retained, or used commercially.
- [ ] Only after written/plan permission, propose a bounded schedule and separate approval for activation.

### P3 — market data and CoinPaprika
- [ ] Reconcile CoinGecko / CoinMarketCap provider licensing against actual product use.
- [ ] Do not expose current restricted market snapshots publicly until the applicable terms permit it.
- [ ] Do not use CoinPaprika Free for NEXORA product development or customer-facing data; evaluate only after a licence appropriate to the actual use is secured.
- [ ] Avoid a third overlapping market feed until source rights and asset-matching quality are clear.

### P4 — product integration
- [ ] Build a provider-neutral UI contract: metric value, unit, provider, source URL, observed time, freshness, and licence/display eligibility.
- [ ] Show stale / unavailable / permission-restricted states clearly.
- [ ] Never treat missing data as zero or an absent record as proof that an event did not happen.
- [ ] Keep provider-level public-display flags separate from ingestion activation.

## Non-actions / explicit boundaries

This audit did not:
- Read or reveal any secret values.
- Invoke Etherscan, Graph, CoinPaprika, CoinGecko, or CoinMarketCap endpoints.
- Trigger any Edge Function or ingestion run.
- Change provider active flags, cron schedules, secrets, RLS, grants, tables, views, or policies.
- Publish or expose any new dataset.
- Merge PR #2 or deploy production.

## Conclusion

The most useful next engineering task is a **provider-neutral EVM adapter tested exclusively with synthetic fixtures and independently licensed public data**, while the Etherscan credential and endpoint calls remain unused pending written permission. Retain The Graph's existing snapshots but keep the provider inactive, and review market-data licences before customer-facing use. CoinPaprika's Free plan is personal-use-only and should not be used as a real-data source for NEXORA's commercial product development or customer-facing application without a suitable licence; use synthetic fixtures instead.
