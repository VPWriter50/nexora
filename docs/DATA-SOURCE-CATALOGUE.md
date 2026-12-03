# NEXORA — Data-source catalogue and integration policy

This is the working source registry for the NEXORA intelligence platform. “Free” means an endpoint may be called without payment under a published free/public allowance; it does **not** automatically grant commercial redistribution, caching, or resale rights. Every adapter must have a recorded terms review before its data is exposed to customers.

## Source status

| Source | Coverage | Access model | Current NEXORA status | Integration role |
|---|---|---|---|---|
| DefiLlama | Protocols, TVL, chains, stablecoins, bridges, fees/yields where endpoint permits | Several public no-key hosts; advanced datasets including raises, hacks/exploits and token unlocks are Pro/API-plan-only | Existing ingestion; expand cautiously | DeFi/protocol and ecosystem intelligence |
| CoinGecko | Asset catalogue, prices, market caps, history, categories, on-chain DEX data | Demo key/free quota; plan and commercial terms apply | Existing scheduled market ingestion | Canonical market reference and token metadata |
| GitHub REST API | Public repositories, releases, contributors, issues, activity and GitHub-reviewed global security advisories | Public global-advisory endpoint works without authentication; unauthenticated rate limits apply | Search discovery, curated upstream releases and reviewed dependency-advisory candidates implemented | Developer activity and open-source dependency risk evidence; not protocol-exploit confirmation |
| Bitcoin Core Announcements | Official security and release announcements | Official RSS link from Bitcoin Core RSS pages | Public RSS; attribution and content reuse terms require review | Integrated as candidate-only ingestion; verify each announcement before classification | Security/release primary-source evidence, not automatic incident confirmation |
| Sourcify API v2 | Individual verified EVM contract lookup, source/bytecode match status, compiler identity/version/settings, metadata and proxy information | Public API; single-contract lookup only; no crawling; request only required fields; cache responses; exponential backoff on 429/5xx; descriptive User-Agent requested | Response normalizer and compiler-settings adapter implemented; no live lookup integration or bulk ingestion enabled | Verified-source evidence for chain/address-specific compiler assessment; exact/match status does not prove a compiler bug is triggered |
| Solidity Compiler Known Bugs | Official list of known security-relevant Solidity compiler bugs, affected versions, severity and trigger conditions | Public JSON in the official Solidity repository; source reuse/attribution review still required | Integrated as candidate-only structured reference ingestion, alongside the official compiler-version-to-bug index | Compiler-version risk context; the index shows which compiler versions contain known bug code, not whether a specific deployed contract triggers a bug |
| Ethereum Foundation Blog | Official protocol, research and ecosystem-support announcements | Public root and category RSS feeds; attribution and content reuse terms require review | Integrated as candidate-only ingestion across root, protocol, research/development and ecosystem-support feeds | Primary-source milestone, testnet and grant-program announcement evidence |
| Alternative.me | Daily Crypto Fear & Greed Index and history | Public no-key API; commercial use allowed with attribution beside displayed data | Integrated in candidate collector and cached public snapshot | Market sentiment context, not a standalone trading signal |
| Ethereum Chain Registry | EVM chain IDs, names, native currencies, RPC and explorer references, testnet metadata | Public static JSON; upstream repository is MIT licensed | Integrated in candidate collector | Chain directory; RPC URLs remain unverified and are never auto-trusted |
| Binance Spot | Exchange spot tickers, trades, order books and candles | Public market-data-only API; no key; terms review required | Optional adapter, disabled pending terms review | Exchange-level price/volume cross-check |
| Kraken | Exchange tickers, order books, trades and asset pairs | Public market-data API; no key; terms review required | Optional adapter, disabled pending terms review | Independent exchange-level price/volume cross-check |
| DEX Screener | Token profiles, community takeovers, boosts, pairs, liquidity, volume | Public endpoints; endpoint-specific limits | Registered, disabled pending terms review | New-token and DEX market discovery |
| GeckoTerminal | Networks, pools, token/pool market data and OHLCV | Public beta API; low request budget | Registered, disabled pending terms review | Long-tail on-chain token/pool discovery |
| Blockscout | Explorer data, transactions, contracts, token transfers, stats | Public API varies by deployed instance | Registered, disabled per-instance review | EVM chain and contract intelligence |
| Etherscan V2 | Explorer/contract/account data across supported chains | Free API key; free-tier chain/endpoint restrictions | Registered, disabled pending key and chain review | EVM verification and contract metadata |
| CoinPaprika | Asset profiles, team/people, events, tickers, exchanges | Free no-key plan is personal-use only | Registered, disabled for commercial use | Research enrichment only if a suitable licence is obtained |
| CoinLore | Asset tickers and reference market data | Public API; current terms need review | Registered, disabled pending terms review | Secondary market cross-check |
| Mempool.space | Bitcoin blocks, mempool, fees and transactions | Public API; service limits/acceptable use apply | Registered, disabled pending terms review | Bitcoin-specific chain intelligence |
| Public RPC providers | JSON-RPC reads for supported networks | Public/community endpoints with variable limits and uptime | Candidate integrations | Chain state, logs and contract reads |
| Official project sources | Docs, announcements, governance forums, release notes, audit reports | Source-specific; cite original publisher | Human-reviewed source registry | Ground truth for claims, milestones and opportunities |
| Launchpads and campaign portals | Token sales, IDOs/ICOs, testnets, quests and airdrops | Source-specific; no universal reliable open API | Human-reviewed connectors | Opportunity discovery |
| RootData and similar private datasets | Fundraising, investors, teams and calendars | Commercial API / free-tier restrictions vary | Not a zero-cost dependency | Consider only if terms and budget permit |

The first worker runs in `candidate_collection_only` mode: it stores source observations for staff review and does not auto-publish any record.

## Cross-exchange comparison policy

NEXORA's staff-only spot comparison prototype reads stored Binance, Kraken, Bybit and OKX ticker observations and maps them to the canonical CoinGecko asset ID only when the normalized base symbol is unique in the token registry. It requires an exact quote-asset match and observations no older than 15 minutes and no more than two minutes apart across venues by default; the actual observation skew is displayed in the staff table. Ambiguous symbols, malformed prices and future/stale observations are excluded. This is an indicative research cross-check, not an executable arbitrage quote. Venue depth, fees, slippage, transfer costs, settlement, quote-asset basis and market impact are not modeled. The exchange adapters remain disabled pending provider-specific terms and display-rights review. See [Cross-exchange comparison implementation notes](CROSS-EXCHANGE-COMPARISON.md).

## First implementation wave

1. **DefiLlama:** protocol catalogue, chain catalogue, stablecoins, DEX and options volume, fees and open-interest overview endpoints. The official API documentation says the free hosts require no key. Do not build on deprecated free yield routes. Fundraising raises, hacks/exploits and token-unlock datasets are Pro/API-plan-only, so they are not part of the zero-cost ingestion worker.
2. **Alternative.me:** daily Crypto Fear & Greed reading; commercial use requires visible attribution immediately beside the displayed data.
3. **Ethereum Chain Registry:** ingest the open EVM chain metadata list; preserve its MIT notice and treat listed RPC endpoints as unverified references only.
4. **Bitcoin Core:** ingest the official security and release announcements RSS feed linked from Bitcoin Core's RSS page. Treat entries as candidate evidence only; verify the original release/security notice before assigning an incident or impact classification.
5. **Solidity compiler known bugs and version index:** ingest the compiler team's `docs/bugs.json` reference and `docs/bugs_by_version.json` index. Preserve bug UIDs, affected/fixed compiler versions, severity, trigger conditions, release dates and the bug-name set associated with each compiler release. The version index is a fast candidate lookup, not proof of contract exposure. The evidence-gated screening utility accepts only source-verified Solidity compiler metadata with an HTTPS evidence URL, compares stable compiler versions and explicit optimizer/IR/ABI settings against known-bug conditions, and emits review candidates or metadata-incomplete results. It does not prove affected code patterns are present, reachable or exploitable.
6. **Ethereum Foundation Blog:** official root and category RSS feeds for protocol, research/development and Ecosystem Support Program announcements. Feed-scoped observation keys preserve provenance when one article appears in multiple feeds; the original source record ID, category and exact feed URL are retained. This intentionally allows separate observations of the same article from different feeds rather than allowing parallel request timing to discard a category. Records remain candidates, and analysts must verify eligibility, dates and program status before treating an item as an active grant, testnet, funding, launch or security event.
7. **GitHub:** scheduled repository searches for blockchain, DeFi, zero-knowledge, testnet, airdrop, DePIN, RWA, grants, accelerators and hackathon leads, plus release metadata from a small curated list of major upstream protocol/tool repositories. The global GitHub Advisory Database adapter collects reviewed advisories for Go, Rust, npm, Maven, GitHub Actions and other package ecosystems. These are open-source dependency vulnerability candidates; analysts must map affected packages to a specific crypto project before drawing conclusions, and they must never be labelled as protocol exploits without independent primary-source evidence. Repository hits and releases are development evidence only, never proof of project legitimacy, audit status, security, a token launch or an active campaign.
8. **CoinGecko:** continue the existing server-side market snapshot pipeline. Keep the API key in Supabase Edge Function secrets only.
9. **Binance Spot and Kraken:** public exchange market-data endpoints are implemented behind explicit feature flags; keep disabled until market-data terms and customer display rights are reviewed.
10. **DEX Screener and GeckoTerminal:** adapters are implemented behind explicit feature flags; remain disabled until terms, rate limits and data display rights are reviewed.
11. **Mempool.space:** optional Bitcoin fee, mempool and chain-tip snapshots behind a feature flag; enable only after service terms and acceptable-use review.
12. **Official sources:** add project-owned websites, documentation, governance forums, audited disclosures and announcement feeds to a reviewed source registry. Do not scrape gated or access-controlled pages.

## Data domains NEXORA will cover

- Assets: coins, tokens, wrapped assets, stablecoins, tokenized real-world assets, contracts, networks and platform mappings.
- Markets: spot prices, market capitalization, volume, supply, OHLCV, pairs, pools, liquidity, exchange listings and derivatives where permitted.
- Ecosystems: chains, L2s, rollups, bridges, validators, RPC availability, explorers, TVL, stablecoin supply and ecosystem metrics.
- Protocols: DeFi categories, lending, DEXs, derivatives, liquid staking, restaking, bridges, vaults, RWA, fees, revenue and yields where permitted.
- Projects: identity, products, teams, founders, investors, repositories, documentation, audits, governance and milestones.
- Capital: funding rounds, valuations when disclosed, lead investors, participants, accelerators, grants and launchpads.
- Tokenomics: allocations, vesting, unlock schedules, emissions, treasury disclosures, circulating-supply methodology and dilution.
- Opportunities: testnets, incentivized networks, airdrops, quests, points, grants, hackathons, IDOs/ICOs and token launches.
- Risk: contract verification, audit evidence, exploit history, admin controls, upgradeability, liquidity concentration, unlock pressure and source conflicts.
- Research: source citations, evidence, confidence, verification status, change history and analyst reports.

## Ingestion rules

- Store every collected item first in `ingestion_records` with provider, external ID, record type, source URL, raw payload, normalized payload and run ID. Materialized public datasets such as the daily sentiment snapshot must have a separate, explicitly reviewed RLS policy.
- Use a run-scoped natural key of run ID + provider + record type + external record ID. Retries within a run are idempotent, while later runs preserve new observations for audit/history.
- Keep candidates pending until validation and review; do not automatically publish every API result as a NEXORA project or opportunity.
- Never equate an exchange listing, boost, social post, GitHub repository, or paid promotion with project legitimacy.
- Preserve source timestamps and retrieval timestamps separately.
- Keep raw provider payloads for audit where terms allow; otherwise store only permitted derived metadata and source references.
- Record API errors at run level, distinguish missing data from true zero, and respect Retry-After/rate-limit headers.
- Cross-check material claims against primary sources. Conflicting provider values remain separate observations, not silently overwritten facts.
- Do not expose provider keys, scheduler tokens, service-role keys or raw private payloads to the browser.

## Current free-tier reality

No single zero-cost provider gives complete A-to-Z coverage. Some datasets have no reliable free API, some are restricted to personal use, and some public APIs are beta or rate-limited. NEXORA should combine independent sources and make coverage gaps visible rather than claim completeness it cannot prove.


## Testnet registry and lifecycle limits

- The Ethereum Chain Registry adapter emits a dedicated `evm_testnet_registry` candidate type for entries marked `testnet=true`, while retaining `evm_chain_registry` for other EVM networks. Each record carries the upstream lifecycle/status value, source attribution, chain ID, explorer/faucet metadata and RPC endpoints marked unverified.
- A missing upstream status is recorded as `unknown`, never silently promoted to `active`. Registry membership and a testnet flag do not prove that a network is currently live, maintained, safe, or accepting users. Analysts must independently check official project documentation and live endpoints before publishing availability claims.
- This is a registry snapshot, not a complete testnet launch/deprecation feed. Historical lifecycle transitions and non-EVM testnets require additional primary-source adapters.


## Categorized GitHub discovery leads

The GitHub repository search adapter now stores specialized lead categories for testnet discovery, airdrop/claim campaigns, grants, accelerators, hackathons and token launches instead of putting all results into the generic repository category. Every candidate retains its originating search query and an explicit warning that a GitHub repository search result is not proof of an active campaign, grant, launchpad, testnet or airdrop. These records are discovery leads only and require primary-source verification. They must not be published as confirmed opportunities or campaigns without corroborating official sources.


## Contract-level compiler screening boundaries

Sourcify API v2 is the intended source-verification evidence provider. The adapter in `web/sourcify-contract.mjs` validates chain/address identity, recognizes only successful runtime verification matches, and extracts the compiler version and settings from the selected response fields. Non-Solidity verified contracts are explicitly separated; missing settings remain unknown rather than being inferred.

The adapter is currently a tested normalization layer, not a deployed API integration. Do not crawl Sourcify's single-contract endpoint or paginate its contract lists to build a bulk mirror. A future lookup surface must be user-initiated, request only `compilation,metadata,match,creationMatch,runtimeMatch,verifiedAt`, reuse cached results, identify the calling service with a descriptive User-Agent, and honor `Retry-After` on 429/5xx responses. For bulk analysis, Sourcify directs users to its daily Parquet dataset or public BigQuery dataset; those routes need a separate licensing, quota, storage and cost review before adoption.

Even an exact source/bytecode match plus a compiler version overlap is only a screening lead. ABI coder mode and other settings may be unavailable; bug-specific source patterns, reachable execution paths, proxy implementations and runtime behavior still require analyst review. No automatic vulnerability verdict or public security claim is generated.


## On-demand contract lookup

`web/contracts.html` provides an analyst-authenticated, single-contract lookup. It invokes the `lookup-verified-contract` Edge Function, which validates the user session, accepts only a numeric EVM chain ID and 20-byte address, requests only the selected Sourcify API v2 fields, identifies itself with a descriptive User-Agent, validates response identity, and enforces an in-memory per-user request ceiling. Sourcify 429/5xx responses are not retried automatically; any Retry-After value is passed back to the caller.

The Edge Function caches successful responses for six hours in its isolate memory when that isolate is reused. This is a best-effort cache, not durable shared storage: it can be lost on cold starts and is not a substitute for a persistent cache. No contract payload is written to Supabase tables. The UI loads the official Solidity compiler bug catalogue and version index only after a verified Solidity contract is returned, then performs local screening using the compiler metadata that Sourcify actually supplied.

The lookup requires a signed-in Supabase user and the Edge Function's default JWT verification. The in-memory rate limit is best-effort per isolate; it is not a global abuse-prevention boundary. Before public launch, add durable shared rate limiting and a persistent cache (or a provider-approved shared cache) and verify the deployment's JWT configuration. The function has not been deployed in this branch-only change.


## Contract proxy inspection

The contract desk can query an analyst-supplied HTTPS JSON-RPC endpoint directly from the browser using read-only `eth_chainId`, `eth_getCode`, `eth_getStorageAt`, and (for a detected beacon) `eth_call` requests. It checks the canonical EIP-1167 45-byte minimal-proxy runtime pattern and the EIP-1967 implementation, beacon and admin slots. For beacon proxies it calls the standard `implementation()` selector to resolve the current logic address, then checks whether implementation bytecode exists. The browser validates the returned chain ID against the requested chain and does not send wallet credentials or sign transactions.

RPC endpoints and any query-string API keys are supplied by the analyst, are sent directly to that RPC provider, and are not saved by NEXORA. Use an endpoint you trust; provider CORS policy may prevent browser requests. The current check does not resolve every proxy family (including all UUPS, diamond/facet, custom storage, or metamorphic patterns), does not prove execution paths, and does not inspect historical implementation changes. An admin slot alone is not treated as proof of a proxy. The result is a proxy signal, not a security audit.

Specification reference: [Ethereum ERC-1967](https://eips.ethereum.org/EIPS/eip-1967). The implementation and beacon slots are standardized; beacon proxies require a call to `implementation()` to resolve the logic contract.

## Crypto tools directory

`web/crypto-tools.html` and `web/crypto-tools.mjs` provide an informational, manually curated directory of crypto service providers and tools. Each entry currently exposes its provider homepage as a source link, a catalogue-record review date, a declared verification status, and a regional-availability assessment. The current status for all entries is **not independently verified** and regional availability is **not assessed**. The review date refers only to maintenance of the NEXORA catalogue record; it must not be interpreted as a current provider audit, proof of licensing, or confirmation that a service is available in a particular jurisdiction. Entries are not endorsements or safety ratings.

The comparison view presents the same declared metadata alongside category, purpose, custody/interaction model and network scope. Do not promote an entry to independently verified without checking current primary evidence, recording the exact source URL and evidence date, and documenting the scope of the verification. A homepage link alone is not evidence of licensing, security, fee schedules, supported assets, custody arrangements or geographic eligibility.

The market converter reads the latest available `tokens` and `token_market_snapshots` rows visible to the public client. It converts between listed assets and USD from those snapshots, displays observation timestamps, and warns when the older input observation exceeds 48 hours. It is not an executable quote, does not fetch a live exchange order book, and depends on existing database read policies and ingestion freshness. No paid API or new credential is required.


## Provider intelligence review model

`supabase/proposed/provider-intelligence.sql` defines a proposed, staff-reviewed provider directory, source-evidence register and append-only review-event history. It is a **proposal only** and has not been applied to the live Supabase project. It depends on the staff-role helper from `research-access.sql`.

A provider is not considered verified merely because its homepage loads or because NEXORA lists it. The database gate requires five supporting evidence categories for one explicitly named country scope: official homepage, fees, supported networks, regional availability and custody model. Each item must have a source URL, title, reviewer and checked timestamp within the preceding 90 days; future-dated evidence is rejected. A verified label is therefore limited to the recorded country scope and does not mean a security audit, legal opinion, licensing determination, investment recommendation or global availability guarantee. Evidence that contradicts a claim can be recorded separately. Review history is read-only to staff after insertion; analysts and admins can append events.

The evidence policy deliberately prefers first-party material and captures a timestamp because provider facts change. For example, [Coinbase's fee disclosure](https://help.coinbase.com/en/coinbase/trading-and-funding/pricing-and-fees/fees) says fee details vary by region and can change, while [Kraken Wallet's supported assets and networks page](https://support.kraken.com/articles/supported-assets-and-networks) publishes a dated network/asset scope. Such pages are examples of source types, not a completed NEXORA verification of either provider. Do not infer India availability from a global marketing page or an unrelated country-specific help page.

The migration seeds no providers and grants no automatic verification. The current static web directory remains separately labelled `Not independently verified` until a future authenticated UI and a reviewed evidence set are connected. Do not apply this proposal to production without explicit approval and a rehearsed migration sequence.

## Provider review workspace

`web/provider-review.html` is the authenticated staff interface for the proposed provider intelligence tables. It supports private draft creation, evidence capture, country-scoped status decisions, publication toggles and review-event history. The page checks the existing `nexora_my_roles` RPC and separates analyst/admin write controls from reviewer read-only access. It uses the public publishable key only; authorization remains enforced by Supabase RLS and the proposed database trigger.

The workspace requires the proposed `provider-intelligence.sql` migration and the existing staff-role schema to have been applied in a reviewed environment. It is not expected to function against the current production schema before that migration. No migration was applied and no staff role was assigned as part of this work.


## Public provider directory integration

The public Crypto Tools page now attempts to read only `provider_directory` rows where `published = true`. It displays the country-scoped verification status, last review date, regional availability label and provider homepage from each published row. Internal evidence URLs, reviewer identities and review-event notes are not queried by the public page. Unpublished drafts and all evidence/review-history tables remain inaccessible to anonymous users under the proposed RLS policies.

The existing 44-entry manually curated catalogue remains the fallback and is still explicitly labelled not independently verified. When a published database record matches a curated provider name, the published record overrides that card; additional approved providers are appended. If the provider table or its public policy is unavailable, the page reports that it is showing the fallback catalogue instead of failing the entire tools page.

The provider-intelligence proposal also enforces `published = false OR verification_status = 'verified'` as a database constraint and removes authenticated DELETE grants on provider records. Its public RLS policy additionally hides records whose country review is older than 90 days or future-dated. Evidence insertion timestamps are assigned by the database, and authenticated review decisions must identify the signed-in reviewer. This is defense in depth: the public page never writes provider data, and the database rejects attempts to publish unverified records even if the review UI is bypassed. These changes remain proposals and have not been applied to production.


The proposed provider migration seeds all 44 currently curated tools as private `unverified`, unpublished review drafts, preserving their homepage, category, neutral summary and a conservative custody-model classification. The seed is idempotent by slug and uses `ON CONFLICT DO NOTHING`, so rerunning it does not overwrite an analyst's reviewed record. These seed rows are not endorsements or verified provider facts; they simply pre-populate the internal review queue and remain invisible to the public directory until country-specific evidence is collected and a reviewer publishes them.


## Expanded free-first API review — 3 December 2026

The supplied provider catalogue has been evaluated in a separate staged integration plan: [API Integration Roadmap](./API-INTEGRATION-ROADMAP-2026-12-03.md). It records source priorities, free-tier constraints, licensing/redistribution caveats, and implementation waves across market data, exchanges, on-chain, DeFi/DEX, NFTs, news/social, security, derivatives and fiat FX.

Key corrections to common “free API” assumptions:
- CoinGecko Demo/free access is not a commercial-use licence; attribution alone does not grant commercial rights.
- CoinMarketCap Basic advertises commercial use, but its terms prohibit standalone data resale/redistribution and limit the end-user usage scope.
- CoinCap V3 currently requires a bearer token and documents 500 free credits/month at 5 requests/minute.
- CoinPaprika's free plan remains personal-use only; CoinLore requires written consent for use.
- DefiLlama's old free yield endpoints are deprecated; current yield endpoints are on its API plan.
- GeckoTerminal is beta and documents a 30 requests/minute free API limit.
- GoPlus currently documents free API access at 30 calls/minute.
- Bitquery's free access is a limited trial/credit allowance, not a durable production quota.
- CoinGlass Hobbyist is a paid, personal-use plan; NewsAPI Developer is for development/testing; OpenSea API data cannot be commercialized without express written permission.

These findings do not automatically enable or disable production sources. Every adapter remains subject to source-specific terms review, endpoint-level rate limits, attribution, retention and caching controls.
