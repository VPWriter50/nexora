# NEXORA — Crypto Intelligence

**Release status: pre-release preview; not yet approved for a commercial production launch.**  
Last backend audit: 4 December 2026.

NEXORA is a research-led crypto intelligence workspace for project discovery, ecosystems, token and market context, governance, funding, official project updates and evidence-based research. It is not an exchange, wallet, trading terminal, or investment-advice service.

- **Repository:** https://github.com/VPWriter50/nexora
- **Current preview:** https://nexora-60v.pages.dev/
- **Frontend entry point:** `index.html` (static HTML/CSS/JavaScript; no package build step)
- **Supabase project:** `vbsfwjrezueougnjbtfe` (PostgreSQL 17)
- **Deployment model:** Cloudflare Pages, static root output. The Cloudflare project configuration and current deployment state still require owner-side verification.

## Product and current implementation

The existing interface includes overview, project discovery, ecosystem intelligence, authenticated project intelligence, markets and DeFi, token intelligence, funding, testnet/airdrop/token-launch research areas, governance/research workflows, watchlists, private notes, alerts, admin operations, sources and methodology.

Connected capabilities currently include:

- Public ecosystem and token registry reads from narrowly scoped Supabase Data API columns.
- A public Markets & DeFi workspace using DefiLlama, Alternative.me and Frankfurter datasets, with independent failure handling and provider attribution.
- An authenticated research catalogue backed by five read-only, security-invoker views for project profiles, evidence, founders, funding and latest project metrics.
- Email OTP / magic-link authentication, session restoration, profile display-name editing, owner-scoped cloud watchlists and private research-note CRUD.
- Server-side scheduled ingestion for market snapshots, chain registries and metrics, governance, project discovery, protocol metrics, official feeds and network telemetry.

Several visible areas remain prototype or specification-only, not complete public services: comprehensive testnet/airdrop/token-sale listings, database-backed editorial approval, report publishing, alert delivery, admin roles and operational controls. Empty datasets must remain visibly empty; do not invent campaigns, research reports, funding, founders, token prices or verified claims.

## Production database boundary

The production database currently contains **59 public tables, with RLS enabled on all 59**. The browser access model is deliberately narrow:

- Anonymous reads are limited to approved columns on four public data tables: `ecosystems`, `ecosystem_metrics_snapshots`, `tokens` and `token_market_snapshots`.
- Authenticated research reads use five curated views: `v_research_project_catalog`, `v_research_project_evidence`, `v_research_project_founders`, `v_research_project_funding` and `v_research_project_metrics`.
- Private workspace tables are `user_profiles`, `user_watchlist_items` and `research_notes`; their policies are owner-scoped using `auth.uid()`.
- The remaining operational, ingestion and internal research tables are not granted to browser roles.
- Public security-definer function execution is revoked from `PUBLIC`, `anon` and `authenticated`.

**Never place a Supabase service-role/secret key or provider API secret in browser JavaScript, GitHub, SQL output or public documentation.** The frontend uses only the Supabase publishable key. Do not run the legacy `schema.sql` against production; it is an earlier starter schema, not the canonical production schema.

## Latest backend snapshot — 4 December 2026

| Area | Current observation |
|---|---:|
| Projects | 343 |
| Ecosystems | 427 |
| Tokens | 255 |
| Research sources | 392 |
| Evidence records | 471 |
| Verified / unverified evidence | 21 / 450 |
| Projects with linked evidence | 343 |
| Funding rounds | 4 |
| Campaigns / research reports | 0 / 0 |
| Research enrichment tasks | 2,134 |
| Tasks awaiting review / queued | 2,102 / 32 |
| Official RSS/Atom feeds | 27 active; latest check HTTP 200 for all |
| Stored official feed items | 283 (internal review only) |
| Scheduled database jobs | 22 active |
| Failed scheduled cron executions in the last 24 hours | 0 |

The governance vote recovery queues are still working through historical pagination limits. Stored vote rows and queue checkpoints are operational observations, not a claim of complete historical governance coverage. Research tasks and official feed items remain review-gated; automated ingestion does not constitute verification or permission to republish.

## Data-source and licensing controls

A public endpoint or free API tier is not automatically licensed for commercial display, caching, redistribution, resale or use in a competing product.

- **DefiLlama:** public protocol, chain TVL, stablecoin and daily DEX aggregate endpoints. Provider-reported figures must be attributed and described with their observation period and methodology.
- **Alternative.me:** Fear & Greed Index; display linked attribution prominently beside the metric.
- **Frankfurter:** reference FX rates. Values can be delayed or revised and must not be the sole basis for tax, accounting or legal calculations.
- **CoinGecko Demo:** backend market ingestion exists, but Demo access is for development/testing and is not approved for public commercial display or redistribution. Do not treat these snapshots as commercially cleared public data. Obtain an appropriate licence or keep the public market display disabled before commercial launch.
- **CoinMarketCap Basic:** backend ingestion exists. Recheck the current account-specific terms, attribution, caching and redistribution conditions before public display or commercial reliance.
- **DEX Screener:** disabled because the reviewed terms restrict using the API to build, enhance or market a directly competing product.
- **Blockscout, Mempool.space, shared chain RPCs, registry metadata and official project feeds:** some are collected for internal research only. Do not expose or republish their snapshots/items until the relevant provider terms, attribution and reliability conditions have been reviewed.
- **The Graph, Cactus Governance, RootData and expanded Etherscan data:** not approved as live public integrations; credentials, entitlements and/or terms remain outstanding.

The Sources & credits page and provider records should be kept consistent with these restrictions. Internal-only data must not leak into public views or frontend requests.

## Security and operational notes

- The latest security review confirmed RLS on all 59 public tables, no client-role grants on the 42 RLS-enabled tables without policies, and no public/client execution grant on the public security-definer helper.
- The Supabase security advisor still reports leaked-password protection disabled. Enable it in Auth settings before public account onboarding.
- All 22 scheduled jobs were active in the latest inventory; no failed cron executions were recorded in the last 24 hours. Historical ingestion warnings remain visible and should not be rewritten as clean successes.
- The official project feed worker polls 27 feeds every 30 minutes. All feed records remain `internal_review_only` and `unreviewed`.
- Keep backups, restore testing, function logs, ingestion health and queue monitoring part of release operations.

## Pre-release requirements

NEXORA is not ready to be described as a fully live production service until these gates are completed:

1. **Design and frontend:** the founder is completing the Figma design. After it is supplied, map the final screens to existing database objects, preserve the security boundary and clearly label unavailable modules.
2. **Authentication:** verify production and preview Site URL / redirect allow-lists, email delivery, link expiry, session restoration and sign-out in a real browser. Test at least two independent accounts for cross-user isolation. One Auth user exists in the project, but that alone is not proof of successful end-to-end onboarding.
3. **Provider rights:** resolve CoinGecko and CoinMarketCap display/use rights; keep internal-only providers and feed items private. Confirm current terms before enabling any additional provider.
4. **Legal and trust:** publish reviewed Privacy Policy, Terms of Use, cookie/analytics disclosures if applicable, risk and non-advice disclosures, provider credits and a contact route. NEXORA is a provisional working brand and has not been trademark-cleared.
5. **Product completeness:** either implement the remaining opportunity, report, alert, review and admin workflows or hide/label them as planned. Do not imply that prototype pages are live services.
6. **Release testing:** perform real browser tests on desktop and mobile, verify public and authenticated access separately, test error/empty states, check accessibility and security headers, and verify the actual Cloudflare Pages deployment.
7. **Operations:** complete a tested backup/restore and recovery runbook, monitor scheduled jobs and ingestion failures, and confirm that no paid service or quota-consuming provider has been enabled without approval.

## Local preview

Because the frontend is a static HTML application, it can be previewed without a package installation:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Do not deploy the legacy starter schema. For database changes, use reviewed migrations and verify every change against the live production schema.

## Research and safety methodology

- Distinguish verified facts, unverified leads, provider-reported metrics and analyst interpretation.
- Keep source URLs, publishers, retrieval timestamps, confidence and verification status attached to claims.
- Never promote automated discoveries or feed items to verified evidence without human review.
- Never infer that missing public funding data means a project has raised no funding.
- Never infer security, legitimacy, adoption or endorsement from a registry entry, GitHub repository, ranking, provider metric or CROPS assessment.
- Research and market data are informational and are not investment, legal, tax or accounting advice.

## Free data and startup-support workstream

- [Free data and support programme strategy](docs/FREE_DATA_AND_SUPPORT_PROGRAMME_STRATEGY_2026-12-05.md)
- [Machine-readable open data source catalogue](data-sources/catalog.json)
- [Catalogue rights-guardrail tests](data-sources/catalog.test.mjs)
- [Source-specific permission gate](data-sources/permission-gate.mjs) and [tests](data-sources/permission-gate.test.mjs)
- [Canonical on-chain observation schema](docs/CANONICAL_ONCHAIN_OBSERVATION_SCHEMA.md), [normalizer and quality checks](data-sources/chain-observation.mjs), and [tests](data-sources/chain-observation.test.mjs)
- [Offline AWS Ethereum row mapper](data-sources/aws-ethereum-mapper.mjs) and [precision/provenance tests](data-sources/aws-ethereum-mapper.test.mjs)
- [Data permission and ingestion boundary](docs/DATA_PERMISSION_AND_INGESTION_BOUNDARY.md)
- Data-source entries are research metadata only. No newly researched source is enabled for ingestion, public display, commercial use or redistribution until its applicable rights are verified.

## Operational documentation

- [Launch readiness and remaining gates](docs/LAUNCH_READINESS.md)
- [Official project announcement and release feeds](docs/official-project-feeds.md)
- [Bitcoin network telemetry](docs/bitcoin-network-telemetry.md)
