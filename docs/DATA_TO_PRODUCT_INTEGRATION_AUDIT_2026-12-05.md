# NEXORA Data-to-Product Integration Audit — 2026-12-05

Status: read-only schema and frontend integration audit; documentation only.
Branch: `design/a-to-z-intelligence-ux`
Production/main: unchanged. No database, Auth, RLS, Edge Function, provider-ingestion, secret, or Cloudflare changes were made.

## Executive summary

The live Supabase project is healthy (Postgres 17). The public schema currently exposes **64 base tables, 43 views, 64/64 base tables with RLS enabled, and 36 policies**. This is materially larger than the older 23-table baseline recorded in prior project notes; use this audit as the newer schema inventory.

The frontend is not yet consuming most of that data. The public shell's direct database loader currently fetches only `ecosystems` and `tokens`. The authenticated research catalogue reads four research views. Workspace features read user/organization tables and the public organization-profile view. Stored market snapshots, governance feeds, network telemetry, protocol metrics, and ingestion-health views exist in Supabase but are not yet wired into the corresponding public product screens.

## Verified live data inventory

Selected current table counts and latest observed timestamps from read-only queries:

| Area | Rows | Latest timestamp / note |
|---|---:|---|
| Ecosystems | 427 | Registry count |
| Projects | 363 | Updated 2026-12-05 00:40 UTC |
| Tokens | 261 | Created 2026-12-05 00:15 UTC |
| Research sources | 412 | Retrieved 2026-12-05 00:40 UTC |
| Evidence | 572 | Created 2026-12-05 00:40 UTC |
| Funding rounds | 4 | Latest created 2026-11-26 |
| Campaigns | 0 | Empty |
| Token market snapshots | 3,074 | Latest observed 2026-12-05 00:17 UTC |
| Ecosystem metric snapshots | 5,112 | Latest observed 2026-12-05 00:00 UTC |
| Research reports | 0 | Empty |
| Research notes | 0 | Empty |
| User watchlist items | 0 | Empty |

Counts are database inventory values at audit time, not claims about unique active entities, provider completeness, licensing, or current live market prices. Snapshot timestamps must be displayed with freshness context.

## Existing frontend → live data contracts

| Product surface | Current frontend integration | Backing objects | Assessment |
|---|---|---|---|
| Ecosystem registry | `loadNexoraDatabase()` requests `ecosystems` | `ecosystems` | Connected; metadata-only in this loader |
| Token registry | Same loader requests `tokens` | `tokens` | Connected; identity/supply metadata only |
| Token market display | Loader intentionally sets snapshot arrays empty | `token_market_snapshots`, `v_token_market_provider_comparison` | Stored data exists; public UI does not consume it |
| Ecosystem metrics | Loader intentionally sets metric arrays empty | `ecosystem_metrics_snapshots` | Stored data exists; public UI does not consume it |
| Research catalogue | Authenticated queries to four views | `v_research_project_catalog`, `v_research_project_evidence`, `v_research_project_funding`, `v_research_project_founders` | Connected for signed-in users |
| Watchlist | Authenticated read/upsert/delete; local cache fallback | `user_watchlist_items` | Connected; currently zero stored rows |
| Private research notes | Authenticated CRUD | `research_notes` | Connected; currently zero stored rows |
| Company/workspace | Membership lookup, organization/profile reads; protected admin function for team operations | `organization_memberships`, `organizations`, `organization_profiles`, `organization_invitations`, `organization_audit_log` | Connected; organization-level scope only |
| Public company profile | Public profile view lookup by slug | `v_public_organization_profiles` | Connected, subject to visibility controls |
| Fear & Greed | Browser fetch to Alternative.me | External public endpoint | Live external fetch; validate provider terms and freshness before broad republication |
| USD/INR reference rate | Browser fetch to Frankfurter | External public endpoint | Live external fetch; reference FX, not an executable rate |
| DeFiLlama-backed dashboard values | Explicitly withheld in frontend | Provider data is not requested | Correctly withheld pending display/redistribution permission |

## High-value database capabilities not yet integrated into product screens

### Markets and token intelligence
- `token_market_snapshots` stores price, market cap, 24h volume, price change and supply observations.
- `v_token_market_provider_comparison` exposes provider comparison and observation-gap fields.
- `v_market_data_reconciliation` exists for market-data reconciliation.
- Integration gap: the current public loader deliberately avoids these records and renders no snapshot-backed metrics. Do not simply expose them until provider attribution, display/redistribution permissions, freshness and RLS/API access are verified.

### Research, evidence and fundraising
- `projects`, `research_sources`, `evidence`, `funding_rounds`, `investors`, `founders`, and the four research views provide a usable project intelligence foundation.
- `v_project_research_quality`, `v_research_candidate_review_queue`, `v_research_enrichment_queue`, and `v_research_enrichment_task_board` support internal research operations.
- `research_reports` is empty; do not present a populated report library.
- `campaigns` is empty; do not present active opportunities, airdrops or testnets as available based on this table.

### Governance
- Snapshot has governance spaces, proposals and votes, plus mapped project relationships and supporting views:
  `snapshot_governance_space_snapshots`, `snapshot_governance_proposal_snapshots`, `snapshot_governance_vote_snapshots`, `governance_project_mappings`,
  `v_snapshot_latest_proposal_feed`, `v_snapshot_governance_project_activity`, `v_snapshot_governance_summary`, and vote coverage/recovery views.
- These are strong candidates for a governance vertical slice. Project mapping confidence and provenance must be shown; an unreviewed mapping is not a verified project relationship.

### Chain and network intelligence
- Registry/snapshot families exist for EVM, Cosmos, Solana, Bitcoin, Etherscan and Blockscout.
- Latest views include `v_evm_chain_registry_latest`, `v_cosmos_chain_registry_latest`, `v_solana_latest_network_metrics`, `v_bitcoin_network_latest_metrics`, `v_etherscan_latest_chain_catalog`, and `v_blockscout_latest_chain_stats`.
- These can support a network explorer and ecosystem health surfaces, but the frontend currently does not load them.

### DeFi / protocol metrics and pools
- `protocol_metric_snapshots`, `protocol_entity_samples`, and `geckoterminal_pool_snapshots` are present, with `v_protocol_metric_snapshots_latest` and `v_geckoterminal_latest_pool_discovery`.
- A full DeFi product still needs verified coverage, methodology, provider rights and appropriate protocol/pool identity resolution. Existing snapshots alone do not establish comprehensive coverage.

### Official feeds and operational quality
- `official_project_feed_registry`, `official_project_feed_items`, `v_official_project_feed_health`, `v_official_project_feed_review_queue`, `data_providers`, `ingestion_runs`, `ingestion_records`, `provider_connection_checks`, and `v_nexora_ingestion_operations_health` support source monitoring and editorial review.
- These are internal/admin surfaces by default. Do not expose raw payloads, queue internals, secrets or operational controls in public pages.

## Recommended implementation sequence

1. **Markets vertical slice (first):** define a permission-reviewed server/data contract for token market snapshots; render provider, observed-at, freshness and unavailable/stale states; use provider-comparison view only where rights permit.
2. **Project intelligence vertical slice:** strengthen the existing authenticated catalogue with explicit evidence/source drill-down, funding/founder attribution and project metrics; preserve verification status and source links.
3. **Governance vertical slice:** connect proposal feed and project activity views with mapping confidence, provider/source attribution, proposal timestamps and vote coverage caveats.
4. **Network explorer vertical slice:** connect latest registry/network views, starting with one well-covered chain family; clearly label provider coverage and observed-at.
5. **Research operations:** expose internal review queues only to authorized staff roles; retain organization boundaries and least privilege.
6. **Workspace refinement:** add meaningful empty states and tests for zero-row watchlists/notes; verify multi-user isolation and organization role checks.

## Integration and security gates

Before wiring any currently unused view/table into a browser client:
- Inspect the view definition and whether it is security-invoker or otherwise safely protected; views can bypass RLS by default.
- Verify grants and RLS policies for the exact user role and access path.
- Confirm provider attribution, licensing, redistribution and caching permissions.
- Confirm stable entity IDs and foreign-key relationships; do not join by display names.
- Preserve source URL, observed timestamp, provider identity and verification state.
- Add loading, empty, stale, partial, no-access and error states.
- Test signed-out, signed-in, multi-user and organization-role cases.
- Never ship service-role/secret credentials to the browser.
- Do not mutate production schema or policies as part of this integration audit.

## Audit limitations

- This was a read-only schema and source-code review. No authenticated end-user browser session or real-device QA was performed.
- Database row counts are point-in-time values and may change with ingestion.
- Table existence and populated rows do not prove public API access, provider redistribution rights, completeness, or frontend readiness.
- No application behavior was changed in this audit; this file records the verified integration map and next implementation gates.
