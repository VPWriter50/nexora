# NEXORA — Crypto Intelligence Platform (early access build 0.2)

A free-first, research-led crypto intelligence web application. The supplied `index.html` is a static frontend that can be previewed immediately. It includes project discovery, candidate profiles, local watchlists, research desk, methodology, funding structure, lifecycle tracking, markets/DeFi, testnet, airdrop, token sale, token intelligence, research/report, alerts and admin/source pages.

## Data integrations

The original v0.2 static preview used browser-side DefiLlama and DEX Screener endpoints. The current feature branch moves scheduled collection to server-side Supabase Edge Functions and keeps privileged credentials out of the browser.

| Source | Data domains | Branch status |
|---|---|---|
| DefiLlama | Protocols, chains, TVL, stablecoins, DEX volume, fees and open interest | Existing deployed chain sync; expanded collector source prepared |
| CoinGecko | Asset catalogue, prices, market cap, supply and market snapshots | Existing deployed scheduled market sync |
| Alternative.me | Daily Crypto Fear & Greed index | Materialized to a cached public snapshot; attribution shown beside display |
| Ethereum Chain Registry | EVM chain IDs, native currencies, explorer and RPC references | Integrated as candidate metadata; RPC endpoints are unverified and not auto-trusted |
| GitHub | Public repositories and developer discovery leads | Included in candidate collector; unauthenticated limits apply |
| DEX Screener | Token profiles, boosts, community takeovers, pairs and liquidity | Adapter implemented but disabled pending terms review |
| GeckoTerminal | New pools and on-chain DEX markets | Adapter implemented but disabled pending beta/terms review |
| Mempool.space | Bitcoin fee estimates, mempool and chain tip | Adapter implemented but disabled pending acceptable-use review |
| Binance Spot / Kraken | Exchange-level market tickers | Adapters implemented but disabled pending market-data terms review |
| Blockscout / Etherscan | Explorer, contract and transaction intelligence | Registered as future connectors; per-chain access review required |
| CoinPaprika | Asset profiles, people and events | Free plan is personal-use only; not enabled for commercial use |
| Official project sources | Fundraising, teams, milestones, audits, testnets, airdrops and token launches | Curated, source-linked research; no universal free API |

See [the data-source catalogue](docs/DATA-SOURCE-CATALOGUE.md) for API access models, rate limits and licensing controls. “Free to call” does not mean unrestricted commercial redistribution.

## Database
`schema.sql` is a Supabase/PostgreSQL starting schema covering projects, sectors, ecosystems, people, sources, claims/evidence, milestones, funding, investors, campaigns, token sales, tokens, unlocks, market snapshots, protocol snapshots, events, reports, API sources, ingestion runs, watchlists and alerts.

It is a legacy v0.2 starter schema, not a replayable export of the connected NEXORA database. The live schema differs materially. See `docs/SCHEMA-RECONCILIATION.md` before using any SQL. Never run the starter schema against the existing project. Never put a Supabase service-role key or provider secret in frontend JavaScript.

## Current authoritative build status (3 December 2026)

The active feature branch is `build/nexora-production-foundation`; pull request #1 is draft/open and must not be merged as part of ordinary development. The branch is not production-ready. Do not run the legacy starter `schema.sql` against the connected Supabase project. The live schema differs materially; proposed migrations are review-only until a fresh owner-run manual logical export has been validated and restored into an isolated target, then the migration chain rehearsed against that restored copy.

For the actual branch deployment instructions, use [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). For the exact backup, security, provider licensing, preview acceptance and promotion gates, use [docs/RELEASE-GATE-CHECKLIST.md](docs/RELEASE-GATE-CHECKLIST.md).

## Preview locally
Open `index.html` in a modern browser, or run a local static server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Preview deployment

The active application is in `web/`. For an isolated Cloudflare Pages preview, use branch `build/nexora-production-foundation`, root directory `web`, and no build command. Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Do not change the existing production Pages project or promote this branch without separate explicit approval.

## Connect the database

The connected NEXORA Supabase project has a live schema that differs materially from the legacy root `schema.sql`. **Do not run the root `schema.sql` against the existing project.** Use the reviewed, ordered scripts under `supabase/proposed/` only after a fresh owner-run export, isolated restore rehearsal and explicit approval. The proposed scripts are not production-applied.

The Free plan does not include Supabase-managed automatic backups or point-in-time recovery. A no-cost manual logical export is documented in [the backup/restore runbook](docs/BACKUP-RESTORE-RUNBOOK.md), using the Supabase CLI to export roles, schema and data. This is not a complete project backup: managed Auth/Storage schemas, Storage object bytes, Edge Function deployments, secrets and project settings need separate handling.

Keep publishable keys in browser configuration only where intended; keep service-role keys and provider credentials server-side in protected secrets. Never commit credentials or paste them into chat.

## API integration roadmap
| Source | Role | Credential / next step |
|---|---|---|
| DefiLlama | TVL, protocols, chains, yields | Public endpoints used in frontend preview; confirm endpoint-specific terms |
| DEX Screener | DEX pairs, liquidity, volume | Public endpoint used in frontend preview; obey published rate limits |
| RootData | Project discovery, funding, investors, calendars | Create API account; free tier currently advertises 1,000 monthly credits; store key server-side |
| CoinGecko | Prices, market cap, token metadata | Create Demo API key; server-side integration recommended |
| GitHub | Repositories, releases, developer activity | Public REST API; token recommended for higher rate limits |
| Etherscan | Contract and chain explorer data | API key and supported-chain plan vary |
| Official project sources | Testnets, airdrops, token sales, milestones | Curated source registry and reviewed ingestion; no universal reliable free API exists |

## What is not yet production-ready

- The proposed SQL migrations are not applied to production; authenticated pages depend on the reviewed access model.
- The new multi-source collector and guarded function source are not deployed; the two existing production sync functions and cron schedules remain unchanged.
- Fundraising, investor, testnet, airdrop, token-sale, token-unlock, news and security/exploit source connectors still need implementation and verification.
- Alert rules are saved but no evaluator or email/push notification delivery is active.
- The candidate inbox does not auto-publish data. Every project/opportunity claim still requires source verification and human review.
- Full end-to-end testing with an authenticated staff account, operational monitoring, privacy/terms review and production rollout remain outstanding.

## Important
NEXORA is a provisional working brand, not trademark-cleared. The project records in the starter UI are research candidates, not investment recommendations. This product is not financial advice.


## Current build branch

The active implementation work is on `build/nexora-production-foundation`; it is intentionally not merged into `main`.

### New application surfaces

- `web/index.html` — live, read-only dashboard for token markets, ecosystems/TVL and project records.
- `web/research.html` — authenticated research desk for source collection, evidence review, report drafting/publication and testnet/airdrop/token-sale campaign records.
- `web/portfolio.html` — authenticated project registry, funding-round records, investor directory and token-unlock records.
- `web/watchlists.html` — authenticated per-user watchlists and saved alert-rule configurations (notification delivery is not implemented yet).
- `web/ingestion.html` — staff-only ingestion run monitor and candidate review inbox; accepts/rejects leads without auto-publishing.
- `supabase/functions/ingest-public-intelligence/index.ts` — server-side, service-role-only candidate collector for DefiLlama protocol/chain/stablecoin/DEX/options/fees/open-interest data, Alternative.me sentiment, EVM chain registry metadata and GitHub repository and testnet/airdrop/DePIN/RWA lead discovery, with optional DEX Screener, GeckoTerminal, Mempool.space, Binance Spot and Kraken adapters behind explicit feature flags.
- `docs/DATA-SOURCE-CATALOGUE.md` — source coverage, access models, licensing cautions and the A-to-Z data roadmap.

### Required setup before the research desk can be used

The authenticated desks require the proposed SQL in this order: `supabase/proposed/security-hardening.sql`, `supabase/proposed/research-access.sql`, then `supabase/proposed/user-workspace.sql`. The discovery pipeline additionally requires `supabase/proposed/intelligence-ingestion.sql`. Review and rehearse all scripts on a restored database before any production application. These scripts are not applied to production. After applying the reviewed access model, the founder must create a Supabase Auth account and manually assign the first admin role using the bootstrap SQL comment in `research-access.sql`. Do not assign roles from user-editable metadata.

### Deployment

For an isolated Cloudflare Pages preview, use the `build/nexora-production-foundation` branch, root directory `web`, and no build command. See `docs/DEPLOYMENT.md`. The existing production site and database have not been changed.

### Current limitations

The dashboard is read-only. Research workflows are implemented in the client but depend on the reviewed SQL access model before they can persist. The first multi-source candidate collector is now versioned for DefiLlama protocols/chains/stablecoins/DEX/fees/open interest, Alternative.me sentiment and GitHub repository discovery. It also includes optional Mempool.space, DEX Screener and GeckoTerminal adapters. DEX Screener and GeckoTerminal adapters are present but disabled by default pending terms review. Automated fundraising, official opportunity feeds, token unlock schedules, security intelligence and news integrations remain later build stages. Saved alert rules do not yet run an evaluator or send notifications. The existing scheduled ingestion Edge Function sources and new multi-source collector are versioned and include service-role-only caller checks, but none of the branch changes has been deployed. No AI API dependency is required for the current work.
