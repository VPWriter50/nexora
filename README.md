# NEXORA — Crypto Intelligence Platform (early access build 0.2)

A free-first, research-led crypto intelligence web application. The `index.html` frontend includes project discovery, candidate profiles, local watchlists, research desk, methodology, funding structure, lifecycle tracking, markets/DeFi, testnet, airdrop, token sale, token intelligence, research/report, alerts and admin/source pages. The Ecosystem Intelligence page and Token Intelligence page read approved public fields from the live Supabase database. Project discovery, editorial actions, watchlists and several opportunity modules remain prototype/local-only until their secure data and authentication workflows are implemented.

## Live integrations included
- DefiLlama public endpoint: `https://api.llama.fi/protocols` (protocol catalogue and TVL).
- DEX Screener public endpoint: `https://api.dexscreener.com/latest/dex/search` (pair search, price, liquidity and volume).

These are browser-side public integrations for the initial static preview. API availability, CORS, rate limits and provider terms may change. Market data is not independently verified research. Other sections are structured product modules, not falsely represented as live populated data.

## Database
The live Supabase project is `vbsfwjrezueougnjbtfe` (PostgreSQL 17). Production now has 26 public tables: 23 core research/ingestion tables plus three private workspace tables (`user_profiles`, `user_watchlist_items`, `research_notes`). `schema.sql` is an earlier starter schema and is not the canonical production schema. The frontend uses the public publishable key and a narrowly scoped anonymous column allowlist for four read endpoints. RLS is enabled on all 26 public tables. The four public SELECT policies remain limited to the ecosystem/token data endpoints; the three workspace tables have owner-scoped authenticated policies and no anonymous access. The other 19 core tables remain closed to browser roles. Do not grant broad browser access to them. Never put a Supabase service-role key or provider secret in frontend JavaScript.

## Preview locally
Open `index.html` in a modern browser, or run a local static server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish a free preview
1. Create a GitHub account and a new repository named `nexora`.
2. Upload `index.html` (and keep `schema.sql`, `README.md` in the repository).
3. In Cloudflare, open Workers & Pages → Create → Pages → Connect to Git.
4. Select the repository. Framework preset: None. Build command: leave empty. Build output directory: `/` (or `.` if prompted).
5. Deploy. Cloudflare will provide a `*.pages.dev` address. No custom domain is required for this first preview.

## Database connection
The deployed frontend is already connected to the existing NEXORA Supabase project using its public publishable key. Do not rerun the legacy `schema.sql` against production: it does not match the current 23-table production schema. Browser requests are limited to the approved read columns. Privileged ingestion uses server-side Supabase Edge Functions with JWT verification and service-role authorization; service-role credentials must never be placed in frontend code.

## API integration status
| Source | Role | Current implementation |
|---|---|---|
| DefiLlama | TVL, protocols and chains | Public browser endpoints plus server-side chain sync and daily top-100 protocol discovery; latest TVL snapshots stored in `project_metrics_snapshots` and exposed through an authenticated read-only view |
| DEX Screener | DEX pairs, liquidity and volume | Public browser-side pair search; obey provider rate limits |
| CoinGecko | Prices, market cap and token metadata | Server-side `sync-coingecko-markets` Edge Function is deployed; requires its server-side API key |
| GitHub | Open-source blockchain project discovery and repository metadata | Server-side `discover-github-projects` Edge Function; daily scheduled discovery across Ethereum, DeFi, zero-knowledge and Layer 2 topics; candidate-only records remain unverified |
| RootData | Project discovery, funding and investors | Not yet connected; credentials must remain server-side |
| Etherscan | Contract and chain explorer data | Not yet connected; API access and supported chains depend on provider plan |
| Official project sources | Testnets, airdrops, token sales and milestones | Requires curated source registry and reviewed ingestion; no universal reliable free API exists |

## What is not yet production-ready
- Frontend email-link authentication, session restoration, account/profile editing, cloud watchlist sync, and private research-note CRUD are now implemented in `index.html`. The private database foundation uses owner-scoped profiles, watchlist items and research notes with RLS. End-to-end email delivery, redirect allow-list configuration, authenticated multi-user isolation, and Cloudflare deployment still require live browser verification. Admin roles and database-backed editorial forms remain unimplemented.
- Automated GitHub discovery now runs daily and stores repository metadata, source provenance, ingestion audit records and explicitly unverified project candidates. This is a discovery feed, not a complete global project universe or independent project verification.
- Automated DefiLlama discovery now runs daily, imports the top 100 protocols with positive provider-reported TVL, stores source-linked candidate records and daily TVL snapshots, and keeps the research evidence explicitly unverified.
- RootData funding/investor connector, Etherscan contract intelligence, source-change monitoring, retry/dead-letter handling and alert delivery remain to be built.
- A verified global testnet/airdrop/IDO/ICO dataset. Candidate records must be collected and checked; the prototype intentionally does not fabricate active opportunities.
- Security review, privacy policy, terms, monitoring, backups and domain/trademark clearance.

## Important
NEXORA is a provisional working brand, not trademark-cleared. The project records in the starter UI are research candidates, not investment recommendations. This product is not financial advice.


## Private workspace foundation (3 Dec 2026)
The production database now includes:
- `user_profiles`: a profile row keyed to `auth.users.id`, readable and editable only by its owner.
- `user_watchlist_items`: private project/token/ecosystem watchlist records, unique per user and entity.
- `research_notes`: private, user-owned research notes with draft/published/archived status.

All three tables have RLS enabled. Anonymous access is denied. Authenticated SELECT/INSERT/UPDATE/DELETE privileges are limited to the workspace tables, and every policy checks `auth.uid() = user_id` (or the profile ID). No public research-table permissions were expanded. The frontend authentication flow and account settings still need implementation and end-to-end testing before these tables are used by the UI.

## Database performance baseline (3 Dec 2026)
Eight uncovered foreign-key columns received dedicated indexes. A post-migration catalog check confirmed that all 29 public foreign keys now have a valid leading-column index. The Supabase performance advisor no longer reports unindexed foreign keys. Remaining unused-index notices are informational and should be reassessed after real query traffic exists; do not drop indexes based only on a low-traffic advisor snapshot.


## Authentication and private workspace UI (3 Dec 2026)
The single-page frontend now loads the pinned Supabase JavaScript v2 UMD client and implements:
- Email OTP / magic-link registration and sign-in via Supabase Auth.
- Session persistence and restoration, plus sign-out.
- Owner-scoped profile display-name editing.
- Account-scoped cloud project watchlist sync and persistence; anonymous browser watchlists are isolated from signed-in accounts to prevent cross-account cache contamination.
- Private research-note creation, editing, listing and deletion (up to the latest 100 notes per account), with explicit project/token/ecosystem association.

The browser contains only the Supabase publishable key. It does not contain the service-role key. All private workspace operations use the authenticated user's session and the table-level RLS policies; no privileged Edge Function is used for user CRUD.

**Pre-release verification still required:** configure the production and preview site URLs in Supabase Auth URL Configuration (the UI sends the current origin as `emailRedirectTo`); verify email provider delivery and link expiry; test two independent accounts to prove cross-user isolation; test session restoration/sign-out; and verify the Cloudflare Pages deployment. No Auth users existed in production when this UI was committed, so no real email sign-in or multi-user browser test has yet passed.


## Authenticated research catalogue (3 Dec 2026)
Four security-invoker views are available to authenticated users:
- `v_research_project_catalog`: curated project metadata, ecosystem mappings and evidence counts.
- `v_research_project_evidence`: claim text, verification state, confidence and source provenance.
- `v_research_project_funding`: funding rounds and linked investor summaries.
- `v_research_project_founders`: linked founder profiles.

The views use `security_invoker=true` and underlying RLS. Eleven authenticated read policies cover only the selected research tables. Browser-role grants are column-scoped; for example, `evidence.analyst_notes` remains inaccessible. Anonymous SELECT on the views is denied. Temporary transaction tests confirmed that an authenticated session can read the curated views (3 projects, 38 evidence records, 4 funding rounds and 2 founder links in the current dataset), while the private workspace remains owner-isolated. Test identities and rows were rolled back.

The Project Intelligence page now reads these views after sign-in and displays project profiles, evidence status/source links, funding and founders. This is an initial connected catalogue, not yet a complete project universe; only the records currently in the production database are shown. The page must still be exercised in a real browser after Auth redirect configuration and Cloudflare deployment are confirmed.


## GitHub project discovery pipeline (3 Dec 2026)

The server-side `discover-github-projects` Edge Function is deployed with JWT verification enabled and an additional service-role claim check. It queries GitHub's public repository search API for four topic families (Ethereum, DeFi, zero-knowledge and Layer 2), with a minimum of 75 stars, recent repository activity, and forks/archived repositories excluded. It stores candidate project records under a namespaced `gh-` slug, a GitHub source record, and a provenance-linked evidence statement describing repository metadata. It never marks discovered records as verified, featured, low-risk, or investment-worthy. Existing curated projects are not overwritten.

A successful initial run on 3 Dec 2026 discovered and processed 58 repository candidates with zero failed records. The database then contained 61 projects, 96 evidence records and 81 registered research sources. All 58 automated GitHub evidence records remain unverified. The run and each processed repository are retained in `ingestion_runs` and `ingestion_records`.

A daily `pg_cron` job runs this discovery at 00:30 UTC, after the existing DefiLlama (00:00 UTC) and CoinGecko (00:15 UTC) jobs. GitHub's unauthenticated search API has rate limits; the function uses a small fixed query set and does not require a paid token. Candidate discovery is only an input to human research and does not establish project legitimacy, security, adoption or investment merit.


## DefiLlama protocol discovery and TVL snapshots (3 Dec 2026)

The server-side `discover-defillama-protocols` Edge Function consumes the public `https://api.llama.fi/protocols` catalogue. It selects the 100 highest-TVL protocol entries with positive provider-reported TVL, reconciles exact normalized project names against existing records, and creates namespaced `dl-` candidates only when no matching project exists. Each candidate receives a DefiLlama source record and an explicitly unverified catalogue evidence statement. The run stores an audit record for every processed protocol and a timestamped `total_value_locked` row in `project_metrics_snapshots`.

The initial run on 3 Dec 2026 processed 100 of 100 protocols, saved 100 TVL snapshots and created 100 source-linked evidence records with zero failures. After both discovery pipelines completed, the combined production catalogue contained 162 projects, 198 evidence records, 182 research sources and 100 latest DeFiLlama TVL snapshots. The authenticated, security-invoker view `v_research_project_metrics` exposes only the latest TVL snapshot per project to signed-in users. The Project Intelligence catalogue displays the latest reported TVL and observation date; provider metrics are not independently verified and are not investment recommendations.

The DefiLlama protocol discovery job runs daily at 00:40 UTC. Its scheduler request timeout is 60 seconds. Existing DefiLlama chain synchronization remains at 00:00 UTC, GitHub candidate discovery at 00:30 UTC, and CoinGecko market synchronization at 00:15 UTC. Both discovery Edge Function sources, their production migrations and the Supabase function configuration are version-controlled under `supabase/functions/`, `supabase/migrations/` and `supabase/config.toml`.


## Expanded market ingestion (3 Dec 2026)

The CoinGecko market sync now requests up to 250 assets per run (previously 100), validates that each candidate has a finite numeric current price, and reports partial ingestion as `completed_with_warnings` rather than a clean completion. A production invocation of Edge Function version 6 returned HTTP 200 and saved 250 token records plus 250 market snapshots with zero failed records. CoinGecko's coin-list endpoint also returned 21,084 metadata records during that run. The public Token Intelligence page now requests up to 300 token registry rows so the complete 250-asset market set is not truncated by its prior 200-row client limit.

The market snapshot is periodically refreshed, not a tick-by-tick exchange feed. CoinGecko's Demo API is intended for exploration/testing; commercial production use and redistribution rights must be checked against the provider's current plan and terms before launch. NEXORA links to CoinGecko as the data source and must preserve provider attribution where the selected plan requires it.


## Expanded DeFi protocol discovery (3 Dec 2026)

The server-side DefiLlama protocol discovery function has been upgraded from the top 100 to the top 250 protocols by provider-reported TVL. The first production run of version 2 completed successfully: 250 candidates discovered, 250 processed, 250 TVL snapshots saved, 150 new evidence records created, and zero failures. Existing projects are reconciled by normalized name; new candidate records remain unverified. The scheduled daily job continues to run at 00:40 UTC.

The Markets & DeFi dashboard's headline metric is explicitly labelled as the sum of the 12 protocols displayed in its live table, not as global DeFi TVL. This avoids presenting a partial top-12 sum as the entire DeFi market.


## Expanded DeFi market intelligence (3 Dec 2026)

The Markets & DeFi page now retrieves four independent public DefiLlama datasets: protocol catalogue (`/protocols`), chain-level TVL (`/v2/chains`), stablecoin circulating supply (`stablecoins.llama.fi/stablecoins`), and daily DEX volume history (`/overview/dexs`). Each dataset is handled independently with `Promise.allSettled`, so a failure in one provider endpoint does not blank the other metrics. The page labels DEX volume as the latest daily aggregate rather than a live tick feed, and chain TVL as a provider-reported sum.

DEX Screener API calls have been removed from the product UI. Its published API terms prohibit using the API to build, enhance or market a product whose primary purpose directly competes with DEX Screener; NEXORA's intended market-data scope makes that a material licensing risk. The provider remains recorded as inactive pending explicit written permission or a revised licensing agreement. GeckoTerminal public API is not being substituted: its site terms incorporate CoinGecko API terms and impose additional restrictions, while CoinGecko commercial display requires an appropriate paid plan and attribution. We will revisit DEX market integrations after securing suitable data rights.

The three added DefiLlama endpoints were production-tested through the Supabase HTTP client on 3 Dec 2026 and returned HTTP 200. At test time the responses contained 426 chain records, 476 pegged assets, and a latest daily DEX-volume point dated 2026-12-03 UTC. The test values are point-in-time observations, not guaranteed live constants.


## Persistent global DeFi metrics history (3 Dec 2026)

A backend-only Supabase table, `public.global_market_metrics_snapshots`, now stores five daily DefiLlama aggregates: tracked chain TVL sum, tracked chain count, USD-pegged stablecoin circulating supply, stablecoin asset count, and the latest daily DEX volume observation. The new JWT-verified Edge Function `sync-defillama-global-metrics` calls the three public DefiLlama endpoints independently, records partial failures without discarding successful datasets, and writes a corresponding `ingestion_runs` audit record. Its daily cron schedule is 00:50 UTC.

The table has RLS enabled; `anon` and `authenticated` have no table privileges, while the service role can read and insert. It is intentionally not exposed through the public Data API. First production test on 3 Dec 2026 saved all five metrics with zero endpoint failures: 426 chains, 364 valid stablecoin assets, approximately $281.07B pegged-USD supply, approximately $62.22B sum of provider-reported chain TVL, and approximately $9.27B latest daily DEX volume for the 2026-12-03 UTC point. These are time-stamped provider observations, not guaranteed current values or financial advice.

## Approved external data providers and licence governance

NEXORA uses provider-specific integration controls. A public or free endpoint is not automatically licensed for commercial display, caching, redistribution, or competitive use. Provider status is recorded in `public.data_providers`; inactive providers must not be called by product code.

### Active integrations
- **DefiLlama** — public protocol, chain TVL, stablecoin and daily DEX aggregate endpoints. Attribution is provided in the interface.
- **Alternative.me Fear & Greed Index** — latest sentiment score. Commercial display is allowed under its published rules when prominent attribution appears beside the metric. NEXORA displays adjacent attribution.
- **Frankfurter** — reference FX rates, including USD/INR. Frankfurter aggregates official central-bank/institution rates; underlying source-provider terms govern the rates. Values may be delayed, missing or revised and are not suitable as the sole basis for tax, accounting or legal calculations.

### Account/key required before activation
- **CoinMarketCap Basic** — free Basic currently advertises 15,000 monthly API credits, 50 requests/minute, 15-second refresh and commercial-use rights for one product (up to 100,000 users). The licence does not allow standalone data resale or redistribution. Create the account and API key in the user's own developer account; store the key only as a Supabase Edge Function secret. Do not put it in browser code, GitHub, SQL, or chat. Activate only after the key is securely configured and the current plan terms are rechecked.
- **CoinGecko Demo** — development/testing only; not approved for public commercial display. A paid plan with suitable commercial rights is required before commercial launch.

### Disabled / licence review
- **DEX Screener** — disabled because its API terms restrict use to construct, enhance or market a directly competing product.
- **Etherscan** — not integrated; current API terms contain restrictions on competing services, commercial use and automated data collection without permission.
- **CoinLore** — documented public API, but a sufficiently clear commercial display/caching/redistribution licence has not yet been established; disabled pending written clarification.
- **GeckoTerminal, CoinPaprika, CoinCap, Binance, Bybit, OKX, Kraken, 0x, Bitquery, Moralis, Alchemy, Helius, QuickNode, OpenSea, Reservoir, CryptoCompare, CryptoPanic, NewsAPI, Reddit, Bluesky, LunarCrush, GoPlus, Chainabuse, Zerion, Coinglass and Deribit** — candidates for later review, not assumed to be approved solely because free access is advertised. Confirm the current plan's public-display, storage, attribution, rate-limit and competing-product terms before implementation.

### Frontend live data
The Markets & DeFi workspace independently requests six datasets: DefiLlama protocols, chain TVL, stablecoins and DEX daily volume; Alternative.me sentiment; and Frankfurter USD/INR reference FX. Each request is isolated with `Promise.allSettled`; provider failures are displayed as partial availability rather than hiding successful datasets.

## Public token-market page reliability fix (4 Dec 2026)

The static frontend now loads its four public database datasets independently with `Promise.allSettled`. A failed ecosystem endpoint can no longer prevent the Token Intelligence page from rendering successfully retrieved token registry and market data. The browser market query is limited to the CoinGecko provider and the most recent seven days, so it does not mix in CoinMarketCap snapshots whose public commercial display permissions remain under review, and it avoids pulling the full historical snapshot table on every page load.

The public Data API read surface remains column-scoped: anonymous access is granted only to the ecosystem fields used by the public catalogue and the market snapshot provider identifier needed for the CoinGecko filter. Existing RLS policies remain enabled; raw provider payloads, API secrets and internal research/governance tables are not exposed. The production registry currently contains 255 tokens, with 254 having CoinGecko market snapshots in the latest seven-day window. Values are provider observations, not tick-by-tick prices.

## Enrichment recovery cadence (4 Dec 2026)

The Snapshot time-window worker runs at minutes `2,12,22,32,42,52` UTC (two windows per invocation, approximately one GraphQL request/second). The ETHBEAT project-detail worker runs at minutes `5,25,45` UTC (40 tasks per invocation, approximately one request/second, 120-second scheduler timeout). Both schedules are active and verified in `cron.job`.

The historical ETHBEAT detail queue completed on 4 Dec 2026: all 596 contract/token tasks completed with zero failed tasks. The snapshot tables contain 4,749 contract rows and 3,450 token rows; these are timestamped observations, not counts of unique deployed contracts or unique tokens. New projects are automatically queued, and completed detail tasks are eligible for refresh after 30 days.

## Bitcoin network telemetry (4 Dec 2026)

A backend-only integration now collects low-frequency Bitcoin network observations from the public Mempool.space REST API: mempool activity, recommended fee rates, block-tip height, difficulty-adjustment progress and weekly hashrate/difficulty. Five endpoints are requested sequentially with a one-second pause; the scheduled worker runs every 30 minutes. The first production test succeeded across all five endpoints and saved 15 metric observations with zero failures. RLS is enabled and browser roles have no access. Commercial display and redistribution permissions have not been established, so these observations remain internal until provider terms are clarified. See `docs/bitcoin-network-telemetry.md`.

## Official project announcement and release feeds (4 Dec 2026)

Twenty-three official RSS/Atom feeds now cover Ethereum Foundation announcements, Go Ethereum, Agave, Uniswap v4, Arbitrum Nitro, Aave V3, AvalancheGo, Cosmos SDK, Polygon Bor, Reth, Cairo, Wormhole, Optimism, Chainlink, Celestia, Sui, Aptos, NEAR, Polkadot SDK, ZKsync Era, Scroll, EigenLayer contracts and Starknet.js. The expanded production sync returned HTTP 200 for all 23 feeds and stored 241 entries, with zero failed feeds or records. Items are deduplicated by feed and publisher item identifier. They remain internal and unreviewed: no automatic project matching, verified-evidence promotion or public republication. RLS is enabled and browser roles have no access. Provider acknowledgements and links are listed on the Sources & credits page. The worker runs every 30 minutes. See `docs/official-project-feeds.md`.# NEXORA — Crypto Intelligence Platform (early access build 0.2)

A free-first, research-led crypto intelligence web application. The `index.html` frontend includes project discovery, candidate profiles, local watchlists, research desk, methodology, funding structure, lifecycle tracking, markets/DeFi, testnet, airdrop, token sale, token intelligence, research/report, alerts and admin/source pages. The Ecosystem Intelligence page and Token Intelligence page read approved public fields from the live Supabase database. Project discovery, editorial actions, watchlists and several opportunity modules remain prototype/local-only until their secure data and authentication workflows are implemented.

## Live integrations included
- DefiLlama public endpoint: `https://api.llama.fi/protocols` (protocol catalogue and TVL).
- DEX Screener public endpoint: `https://api.dexscreener.com/latest/dex/search` (pair search, price, liquidity and volume).

These are browser-side public integrations for the initial static preview. API availability, CORS, rate limits and provider terms may change. Market data is not independently verified research. Other sections are structured product modules, not falsely represented as live populated data.

## Database
The live Supabase project is `vbsfwjrezueougnjbtfe` (PostgreSQL 17). Production now has 26 public tables: 23 core research/ingestion tables plus three private workspace tables (`user_profiles`, `user_watchlist_items`, `research_notes`). `schema.sql` is an earlier starter schema and is not the canonical production schema. The frontend uses the public publishable key and a narrowly scoped anonymous column allowlist for four read endpoints. RLS is enabled on all 26 public tables. The four public SELECT policies remain limited to the ecosystem/token data endpoints; the three workspace tables have owner-scoped authenticated policies and no anonymous access. The other 19 core tables remain closed to browser roles. Do not grant broad browser access to them. Never put a Supabase service-role key or provider secret in frontend JavaScript.

## Preview locally
Open `index.html` in a modern browser, or run a local static server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish a free preview
1. Create a GitHub account and a new repository named `nexora`.
2. Upload `index.html` (and keep `schema.sql`, `README.md` in the repository).
3. In Cloudflare, open Workers & Pages → Create → Pages → Connect to Git.
4. Select the repository. Framework preset: None. Build command: leave empty. Build output directory: `/` (or `.` if prompted).
5. Deploy. Cloudflare will provide a `*.pages.dev` address. No custom domain is required for this first preview.

## Database connection
The deployed frontend is already connected to the existing NEXORA Supabase project using its public publishable key. Do not rerun the legacy `schema.sql` against production: it does not match the current 23-table production schema. Browser requests are limited to the approved read columns. Privileged ingestion uses server-side Supabase Edge Functions with JWT verification and service-role authorization; service-role credentials must never be placed in frontend code.

## API integration status
| Source | Role | Current implementation |
|---|---|---|
| DefiLlama | TVL, protocols and chains | Public browser endpoints plus server-side chain sync and daily top-100 protocol discovery; latest TVL snapshots stored in `project_metrics_snapshots` and exposed through an authenticated read-only view |
| DEX Screener | DEX pairs, liquidity and volume | Public browser-side pair search; obey provider rate limits |
| CoinGecko | Prices, market cap and token metadata | Server-side `sync-coingecko-markets` Edge Function is deployed; requires its server-side API key |
| GitHub | Open-source blockchain project discovery and repository metadata | Server-side `discover-github-projects` Edge Function; daily scheduled discovery across Ethereum, DeFi, zero-knowledge and Layer 2 topics; candidate-only records remain unverified |
| RootData | Project discovery, funding and investors | Not yet connected; credentials must remain server-side |
| Etherscan | Contract and chain explorer data | Not yet connected; API access and supported chains depend on provider plan |
| Official project sources | Testnets, airdrops, token sales and milestones | Requires curated source registry and reviewed ingestion; no universal reliable free API exists |

## What is not yet production-ready
- Frontend email-link authentication, session restoration, account/profile editing, cloud watchlist sync, and private research-note CRUD are now implemented in `index.html`. The private database foundation uses owner-scoped profiles, watchlist items and research notes with RLS. End-to-end email delivery, redirect allow-list configuration, authenticated multi-user isolation, and Cloudflare deployment still require live browser verification. Admin roles and database-backed editorial forms remain unimplemented.
- Automated GitHub discovery now runs daily and stores repository metadata, source provenance, ingestion audit records and explicitly unverified project candidates. This is a discovery feed, not a complete global project universe or independent project verification.
- Automated DefiLlama discovery now runs daily, imports the top 100 protocols with positive provider-reported TVL, stores source-linked candidate records and daily TVL snapshots, and keeps the research evidence explicitly unverified.
- RootData funding/investor connector, Etherscan contract intelligence, source-change monitoring, retry/dead-letter handling and alert delivery remain to be built.
- A verified global testnet/airdrop/IDO/ICO dataset. Candidate records must be collected and checked; the prototype intentionally does not fabricate active opportunities.
- Security review, privacy policy, terms, monitoring, backups and domain/trademark clearance.

## Important
NEXORA is a provisional working brand, not trademark-cleared. The project records in the starter UI are research candidates, not investment recommendations. This product is not financial advice.


## Private workspace foundation (3 Dec 2026)
The production database now includes:
- `user_profiles`: a profile row keyed to `auth.users.id`, readable and editable only by its owner.
- `user_watchlist_items`: private project/token/ecosystem watchlist records, unique per user and entity.
- `research_notes`: private, user-owned research notes with draft/published/archived status.

All three tables have RLS enabled. Anonymous access is denied. Authenticated SELECT/INSERT/UPDATE/DELETE privileges are limited to the workspace tables, and every policy checks `auth.uid() = user_id` (or the profile ID). No public research-table permissions were expanded. The frontend authentication flow and account settings still need implementation and end-to-end testing before these tables are used by the UI.

## Database performance baseline (3 Dec 2026)
Eight uncovered foreign-key columns received dedicated indexes. A post-migration catalog check confirmed that all 29 public foreign keys now have a valid leading-column index. The Supabase performance advisor no longer reports unindexed foreign keys. Remaining unused-index notices are informational and should be reassessed after real query traffic exists; do not drop indexes based only on a low-traffic advisor snapshot.


## Authentication and private workspace UI (3 Dec 2026)
The single-page frontend now loads the pinned Supabase JavaScript v2 UMD client and implements:
- Email OTP / magic-link registration and sign-in via Supabase Auth.
- Session persistence and restoration, plus sign-out.
- Owner-scoped profile display-name editing.
- Account-scoped cloud project watchlist sync and persistence; anonymous browser watchlists are isolated from signed-in accounts to prevent cross-account cache contamination.
- Private research-note creation, editing, listing and deletion (up to the latest 100 notes per account), with explicit project/token/ecosystem association.

The browser contains only the Supabase publishable key. It does not contain the service-role key. All private workspace operations use the authenticated user's session and the table-level RLS policies; no privileged Edge Function is used for user CRUD.

**Pre-release verification still required:** configure the production and preview site URLs in Supabase Auth URL Configuration (the UI sends the current origin as `emailRedirectTo`); verify email provider delivery and link expiry; test two independent accounts to prove cross-user isolation; test session restoration/sign-out; and verify the Cloudflare Pages deployment. No Auth users existed in production when this UI was committed, so no real email sign-in or multi-user browser test has yet passed.


## Authenticated research catalogue (3 Dec 2026)
Four security-invoker views are available to authenticated users:
- `v_research_project_catalog`: curated project metadata, ecosystem mappings and evidence counts.
- `v_research_project_evidence`: claim text, verification state, confidence and source provenance.
- `v_research_project_funding`: funding rounds and linked investor summaries.
- `v_research_project_founders`: linked founder profiles.

The views use `security_invoker=true` and underlying RLS. Eleven authenticated read policies cover only the selected research tables. Browser-role grants are column-scoped; for example, `evidence.analyst_notes` remains inaccessible. Anonymous SELECT on the views is denied. Temporary transaction tests confirmed that an authenticated session can read the curated views (3 projects, 38 evidence records, 4 funding rounds and 2 founder links in the current dataset), while the private workspace remains owner-isolated. Test identities and rows were rolled back.

The Project Intelligence page now reads these views after sign-in and displays project profiles, evidence status/source links, funding and founders. This is an initial connected catalogue, not yet a complete project universe; only the records currently in the production database are shown. The page must still be exercised in a real browser after Auth redirect configuration and Cloudflare deployment are confirmed.


## GitHub project discovery pipeline (3 Dec 2026)

The server-side `discover-github-projects` Edge Function is deployed with JWT verification enabled and an additional service-role claim check. It queries GitHub's public repository search API for four topic families (Ethereum, DeFi, zero-knowledge and Layer 2), with a minimum of 75 stars, recent repository activity, and forks/archived repositories excluded. It stores candidate project records under a namespaced `gh-` slug, a GitHub source record, and a provenance-linked evidence statement describing repository metadata. It never marks discovered records as verified, featured, low-risk, or investment-worthy. Existing curated projects are not overwritten.

A successful initial run on 3 Dec 2026 discovered and processed 58 repository candidates with zero failed records. The database then contained 61 projects, 96 evidence records and 81 registered research sources. All 58 automated GitHub evidence records remain unverified. The run and each processed repository are retained in `ingestion_runs` and `ingestion_records`.

A daily `pg_cron` job runs this discovery at 00:30 UTC, after the existing DefiLlama (00:00 UTC) and CoinGecko (00:15 UTC) jobs. GitHub's unauthenticated search API has rate limits; the function uses a small fixed query set and does not require a paid token. Candidate discovery is only an input to human research and does not establish project legitimacy, security, adoption or investment merit.


## DefiLlama protocol discovery and TVL snapshots (3 Dec 2026)

The server-side `discover-defillama-protocols` Edge Function consumes the public `https://api.llama.fi/protocols` catalogue. It selects the 100 highest-TVL protocol entries with positive provider-reported TVL, reconciles exact normalized project names against existing records, and creates namespaced `dl-` candidates only when no matching project exists. Each candidate receives a DefiLlama source record and an explicitly unverified catalogue evidence statement. The run stores an audit record for every processed protocol and a timestamped `total_value_locked` row in `project_metrics_snapshots`.

The initial run on 3 Dec 2026 processed 100 of 100 protocols, saved 100 TVL snapshots and created 100 source-linked evidence records with zero failures. After both discovery pipelines completed, the combined production catalogue contained 162 projects, 198 evidence records, 182 research sources and 100 latest DeFiLlama TVL snapshots. The authenticated, security-invoker view `v_research_project_metrics` exposes only the latest TVL snapshot per project to signed-in users. The Project Intelligence catalogue displays the latest reported TVL and observation date; provider metrics are not independently verified and are not investment recommendations.

The DefiLlama protocol discovery job runs daily at 00:40 UTC. Its scheduler request timeout is 60 seconds. Existing DefiLlama chain synchronization remains at 00:00 UTC, GitHub candidate discovery at 00:30 UTC, and CoinGecko market synchronization at 00:15 UTC. Both discovery Edge Function sources, their production migrations and the Supabase function configuration are version-controlled under `supabase/functions/`, `supabase/migrations/` and `supabase/config.toml`.


## Expanded market ingestion (3 Dec 2026)

The CoinGecko market sync now requests up to 250 assets per run (previously 100), validates that each candidate has a finite numeric current price, and reports partial ingestion as `completed_with_warnings` rather than a clean completion. A production invocation of Edge Function version 6 returned HTTP 200 and saved 250 token records plus 250 market snapshots with zero failed records. CoinGecko's coin-list endpoint also returned 21,084 metadata records during that run. The public Token Intelligence page now requests up to 300 token registry rows so the complete 250-asset market set is not truncated by its prior 200-row client limit.

The market snapshot is periodically refreshed, not a tick-by-tick exchange feed. CoinGecko's Demo API is intended for exploration/testing; commercial production use and redistribution rights must be checked against the provider's current plan and terms before launch. NEXORA links to CoinGecko as the data source and must preserve provider attribution where the selected plan requires it.


## Expanded DeFi protocol discovery (3 Dec 2026)

The server-side DefiLlama protocol discovery function has been upgraded from the top 100 to the top 250 protocols by provider-reported TVL. The first production run of version 2 completed successfully: 250 candidates discovered, 250 processed, 250 TVL snapshots saved, 150 new evidence records created, and zero failures. Existing projects are reconciled by normalized name; new candidate records remain unverified. The scheduled daily job continues to run at 00:40 UTC.

The Markets & DeFi dashboard's headline metric is explicitly labelled as the sum of the 12 protocols displayed in its live table, not as global DeFi TVL. This avoids presenting a partial top-12 sum as the entire DeFi market.


## Expanded DeFi market intelligence (3 Dec 2026)

The Markets & DeFi page now retrieves four independent public DefiLlama datasets: protocol catalogue (`/protocols`), chain-level TVL (`/v2/chains`), stablecoin circulating supply (`stablecoins.llama.fi/stablecoins`), and daily DEX volume history (`/overview/dexs`). Each dataset is handled independently with `Promise.allSettled`, so a failure in one provider endpoint does not blank the other metrics. The page labels DEX volume as the latest daily aggregate rather than a live tick feed, and chain TVL as a provider-reported sum.

DEX Screener API calls have been removed from the product UI. Its published API terms prohibit using the API to build, enhance or market a product whose primary purpose directly competes with DEX Screener; NEXORA's intended market-data scope makes that a material licensing risk. The provider remains recorded as inactive pending explicit written permission or a revised licensing agreement. GeckoTerminal public API is not being substituted: its site terms incorporate CoinGecko API terms and impose additional restrictions, while CoinGecko commercial display requires an appropriate paid plan and attribution. We will revisit DEX market integrations after securing suitable data rights.

The three added DefiLlama endpoints were production-tested through the Supabase HTTP client on 3 Dec 2026 and returned HTTP 200. At test time the responses contained 426 chain records, 476 pegged assets, and a latest daily DEX-volume point dated 2026-12-03 UTC. The test values are point-in-time observations, not guaranteed live constants.


## Persistent global DeFi metrics history (3 Dec 2026)

A backend-only Supabase table, `public.global_market_metrics_snapshots`, now stores five daily DefiLlama aggregates: tracked chain TVL sum, tracked chain count, USD-pegged stablecoin circulating supply, stablecoin asset count, and the latest daily DEX volume observation. The new JWT-verified Edge Function `sync-defillama-global-metrics` calls the three public DefiLlama endpoints independently, records partial failures without discarding successful datasets, and writes a corresponding `ingestion_runs` audit record. Its daily cron schedule is 00:50 UTC.

The table has RLS enabled; `anon` and `authenticated` have no table privileges, while the service role can read and insert. It is intentionally not exposed through the public Data API. First production test on 3 Dec 2026 saved all five metrics with zero endpoint failures: 426 chains, 364 valid stablecoin assets, approximately $281.07B pegged-USD supply, approximately $62.22B sum of provider-reported chain TVL, and approximately $9.27B latest daily DEX volume for the 2026-12-03 UTC point. These are time-stamped provider observations, not guaranteed current values or financial advice.

## Approved external data providers and licence governance

NEXORA uses provider-specific integration controls. A public or free endpoint is not automatically licensed for commercial display, caching, redistribution, or competitive use. Provider status is recorded in `public.data_providers`; inactive providers must not be called by product code.

### Active integrations
- **DefiLlama** — public protocol, chain TVL, stablecoin and daily DEX aggregate endpoints. Attribution is provided in the interface.
- **Alternative.me Fear & Greed Index** — latest sentiment score. Commercial display is allowed under its published rules when prominent attribution appears beside the metric. NEXORA displays adjacent attribution.
- **Frankfurter** — reference FX rates, including USD/INR. Frankfurter aggregates official central-bank/institution rates; underlying source-provider terms govern the rates. Values may be delayed, missing or revised and are not suitable as the sole basis for tax, accounting or legal calculations.

### Account/key required before activation
- **CoinMarketCap Basic** — free Basic currently advertises 15,000 monthly API credits, 50 requests/minute, 15-second refresh and commercial-use rights for one product (up to 100,000 users). The licence does not allow standalone data resale or redistribution. Create the account and API key in the user's own developer account; store the key only as a Supabase Edge Function secret. Do not put it in browser code, GitHub, SQL, or chat. Activate only after the key is securely configured and the current plan terms are rechecked.
- **CoinGecko Demo** — development/testing only; not approved for public commercial display. A paid plan with suitable commercial rights is required before commercial launch.

### Disabled / licence review
- **DEX Screener** — disabled because its API terms restrict use to construct, enhance or market a directly competing product.
- **Etherscan** — not integrated; current API terms contain restrictions on competing services, commercial use and automated data collection without permission.
- **CoinLore** — documented public API, but a sufficiently clear commercial display/caching/redistribution licence has not yet been established; disabled pending written clarification.
- **GeckoTerminal, CoinPaprika, CoinCap, Binance, Bybit, OKX, Kraken, 0x, Bitquery, Moralis, Alchemy, Helius, QuickNode, OpenSea, Reservoir, CryptoCompare, CryptoPanic, NewsAPI, Reddit, Bluesky, LunarCrush, GoPlus, Chainabuse, Zerion, Coinglass and Deribit** — candidates for later review, not assumed to be approved solely because free access is advertised. Confirm the current plan's public-display, storage, attribution, rate-limit and competing-product terms before implementation.

### Frontend live data
The Markets & DeFi workspace independently requests six datasets: DefiLlama protocols, chain TVL, stablecoins and DEX daily volume; Alternative.me sentiment; and Frankfurter USD/INR reference FX. Each request is isolated with `Promise.allSettled`; provider failures are displayed as partial availability rather than hiding successful datasets.

## Public token-market page reliability fix (4 Dec 2026)

The static frontend now loads its four public database datasets independently with `Promise.allSettled`. A failed ecosystem endpoint can no longer prevent the Token Intelligence page from rendering successfully retrieved token registry and market data. The browser market query is limited to the CoinGecko provider and the most recent seven days, so it does not mix in CoinMarketCap snapshots whose public commercial display permissions remain under review, and it avoids pulling the full historical snapshot table on every page load.

The public Data API read surface remains column-scoped: anonymous access is granted only to the ecosystem fields used by the public catalogue and the market snapshot provider identifier needed for the CoinGecko filter. Existing RLS policies remain enabled; raw provider payloads, API secrets and internal research/governance tables are not exposed. The production registry currently contains 255 tokens, with 254 having CoinGecko market snapshots in the latest seven-day window. Values are provider observations, not tick-by-tick prices.

## Enrichment recovery cadence (4 Dec 2026)

The Snapshot time-window worker runs at minutes `2,12,22,32,42,52` UTC (two windows per invocation, approximately one GraphQL request/second). The ETHBEAT project-detail worker runs at minutes `5,25,45` UTC (40 tasks per invocation, approximately one request/second, 120-second scheduler timeout). Both schedules are active and verified in `cron.job`.

The historical ETHBEAT detail queue completed on 4 Dec 2026: all 596 contract/token tasks completed with zero failed tasks. The snapshot tables contain 4,749 contract rows and 3,450 token rows; these are timestamped observations, not counts of unique deployed contracts or unique tokens. New projects are automatically queued, and completed detail tasks are eligible for refresh after 30 days.

## Bitcoin network telemetry (4 Dec 2026)

A backend-only integration now collects low-frequency Bitcoin network observations from the public Mempool.space REST API: mempool activity, recommended fee rates, block-tip height, difficulty-adjustment progress and weekly hashrate/difficulty. Five endpoints are requested sequentially with a one-second pause; the scheduled worker runs every 30 minutes. The first production test succeeded across all five endpoints and saved 15 metric observations with zero failures. RLS is enabled and browser roles have no access. Commercial display and redistribution permissions have not been established, so these observations remain internal until provider terms are clarified. See `docs/bitcoin-network-telemetry.md`.

## Official project announcement and release feeds (4 Dec 2026)

Twelve official RSS/Atom feeds now cover Ethereum Foundation announcements, Go Ethereum, Agave, Uniswap v4, Arbitrum Nitro, Aave V3, AvalancheGo, Cosmos SDK, Polygon Bor, Reth, Cairo and Wormhole releases. The expanded production sync returned HTTP 200 for all 12 feeds and stored 131 entries, with zero failed feeds or records. Items are deduplicated by feed and publisher item identifier. They remain internal and unreviewed: no automatic project matching, verified-evidence promotion or public republication. RLS is enabled and browser roles have no access. Provider acknowledgements and links are listed on the Sources & credits page. The worker runs every 30 minutes. See `docs/official-project-feeds.md`.