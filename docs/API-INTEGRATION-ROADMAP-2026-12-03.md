## Validation update — 3 December 2026

- GitHub Actions run [#855](https://github.com/VPWriter50/nexora/actions/runs/47015378039) completed successfully on commit `694325561063a8c18fd111ec82ad7356099bdc15`: dashboard smoke tests, Deno Edge Function type-checking, disposable PostgreSQL migration rehearsal, migration idempotency and RLS/publication/user-isolation/provider-evidence assertions all passed.
- A follow-up hardening change now rejects malformed GitHub repository creation/push timestamps, rejects implausibly future timestamps in either field, and preserves missing/invalid engagement counts as unknown rather than silently converting them to zero. Regression fixtures cover malformed timestamps and unknown counts.
- Follow-up validation completed in [GitHub Actions #859](https://github.com/VPWriter50/nexora/actions/runs/47017261833) on commit `9741ffdad65df3b95a1053fc0f5bbfb7b5325c06`: dashboard smoke tests, Deno Edge Function type-checking, disposable PostgreSQL migration rehearsal, migration idempotency and RLS/publication/user-isolation/provider-evidence assertions all passed.
- The PostgreSQL job uses a disposable Supabase-compatible fixture. It is not a restore from the current production database and does not remove the fresh-backup/isolated-restore release blocker.

## Official funding-source coverage — 3 December 2026

- Added [the primary funding-source catalogue](./PRIMARY-FUNDING-SOURCE-CATALOGUE-2026-12-03.md), covering official Ethereum Foundation ESP, Solana Foundation, Arbitrum Foundation, Uniswap Foundation and Stellar Community Fund entry points, plus discovery-only aggregators.
- The catalogue separates standing programmes from individual funding rounds, historical award records from open calls, and opportunity verification from commercial redistribution permission.
- No new funding source has been activated or scraped. Stable interfaces, terms, robots guidance and representative payloads must be checked before an ingestion adapter is implemented.
- Current source pages describe different eligibility models: for example, Ethereum ESP emphasizes open-source public goods, while Solana distinguishes public-good grants from convertible grants for projects with commercial components. These differences must remain visible in any future eligibility model.

# NEXORA API Integration Roadmap — 3 December 2026

## Purpose

This document evaluates the API catalogue supplied for NEXORA and selects a practical, free-first source stack. It is an implementation plan, not a claim that every provider grants commercial redistribution rights. Provider plans and terms change; re-check the linked official documentation before enabling a source or exposing its data publicly.

**Operating constraints**
- Keep the current feature branch isolated: `build/nexora-production-foundation`.
- Do not change production SQL, scheduled jobs, Edge Functions, secrets, or Cloudflare production.
- No paid plans, paid RPC, or mandatory paid dependency.
- Keep credentials server-side in Supabase Edge Function secrets; never expose them in browser code.
- Collect first, normalize second, and publish only after source/evidence review.
- Preserve provider attribution, retrieval time, source timestamp, licence/terms status, and freshness.
- Free endpoint access is not the same as permission to cache, display, redistribute, or commercialize the data.

## Executive decision

### Integrate or expand first

| Priority | Provider | NEXORA use | Decision |
|---|---|---|---|
| P0 | CoinGecko | Existing asset reference and market snapshots | Keep existing scheduled pipeline. Do not expand public/commercial use on Demo terms; confirm licence before product launch. |
| P0 | DefiLlama | Protocols, chains, stablecoins, DEX volume, fees, open interest and TVL | Continue current free endpoints. Avoid deprecated free yield routes and paid-only datasets. |
| P0 | Alternative.me | Daily Fear & Greed | Continue cached snapshot with visible attribution. |
| P0 | DEX Screener | Pair, liquidity, volume, token and new-pair discovery | Enable only after terms review; strong candidate for DEX discovery. |
| P0 | GeckoTerminal | On-chain pools, token/pool OHLCV and long-tail DEX coverage | Enable cautiously; beta API has a published 30 calls/minute limit. |
| Hold | GoPlus Security | Token, address, approval and phishing risk signals | Do not integrate into a commercial/customer-facing feature without express written permission: its API licence restricts direct commercial activity using original API data and requires GoPlus branding. The free 30 calls/minute limit does not grant commercial rights. |
| P1 | CoinMarketCap Basic | Independent market-data cross-check and metadata enrichment | Optional server-side adapter after account setup and terms review. Basic advertises 15,000 monthly credits; commercial rights are limited and do not permit standalone data resale/redistribution. |
| P1 (staged) | Binance, Bybit, OKX, Kraken | Exchange-specific spot tickers and later derivatives | Binance/Kraken adapters already exist; new Bybit/OKX spot ticker normalizers and feature-gated ingestion jobs are now in the branch. Keep all venue flags off pending terms/display-rights review. |
| P1 | Etherscan V2 / Alchemy | EVM explorer, contract, token and RPC lookups | Use on-demand, scoped requests; respect free-tier endpoint/chain limits. Never crawl all chains or mirror datasets. |
| P1 | Solana JSON-RPC / Helius | Solana account, transaction and token intelligence | Prefer official Solana RPC for low-volume reads; Helius only as a quota-managed optional provider. |
| P0 (staged) | Frankfurter | Fiat FX reference rates for converter context | A tested, feature-gated candidate adapter is now in the branch. Keep disabled until intended commercial display/attribution terms are reviewed; show the reference-rate date and never present it as an executable quote. |
| P2 | CryptoCompare News / CryptoPanic | Crypto news discovery | Evaluate after terms, quota and display rights are checked. Store article metadata and link to publisher; avoid republishing article text. |
| P2 | Bluesky / Reddit | Public social discussion discovery | Add only as source-linked research leads; OAuth, API rules, privacy and rate limits apply. No sentiment claims from raw post counts alone. |
| P2 | Alchemy NFT / Reservoir | NFT collection, metadata and marketplace signals | Alchemy is the first candidate; compare endpoint coverage and terms before implementation. |
| Defer | Bitquery | Cross-chain trades, transfers, wallet flows | Trial is short and quota-limited; not a durable zero-cost production dependency. |
| Defer | CoinGlass | Aggregated derivatives metrics | Hobbyist tier is a paid subscription and personal-use scope; not a free commercial foundation. |
| Defer | CoinPaprika | Asset profiles, people and events | Free plan is personal-use only; do not use in a commercial/public product without a suitable licence. |
| Defer | CoinLore | Secondary ticker feed | Terms indicate written consent is needed for use; do not enable without written approval. |
| Defer | NewsAPI | General news search | Free Developer tier is for development/testing, delayed and not for production commercial use. |
| Defer | OpenSea API data | NFT marketplace data | API terms prohibit commercialization of API data without express written permission. Do not build a commercial feature on the free key. |
| Defer | CoinCap | Secondary price feed | Current V3 docs require a bearer token; free tier is 500 credits/month and 5 calls/minute. Too small to be a core market feed. |
| Defer | Blockchair | Multi-chain explorer | Commercial projects are directed to a Premium API key; occasional no-key allowance is not a production commercial grant. |
| Defer | Bitquery, Moralis, QuickNode paid-scale use | Indexed on-chain data | Revisit only if funding or a sustained free allowance with suitable rights is confirmed. |

## Category-by-category source selection

### 1. Core market data

**Canonical now:** CoinGecko scheduled ingestion already exists.

**Cross-check candidate:** CoinMarketCap Basic. Use a narrow set of endpoints and a low refresh cadence; never treat its free allowance as unlimited. Use stable provider IDs rather than ticker symbols for entity matching.

**Do not make core dependencies:** CoinPaprika (personal-use-only free plan), CoinLore (written consent needed), CoinCap (500 monthly free credits), or CoinDesk BPI (verify product/data licensing and scope first).

Important licence note: CoinGecko's Demo/free plan does not grant commercial-use rights; attribution alone does not change that. Paid plans have standard commercial rights but do not permit standalone API/data resale or syndication. CoinMarketCap Basic advertises commercial use for an integrated product, but its licence does not permit standalone redistribution/resale and is scoped to a product whose end users use the product for personal, non-commercial purposes. Obtain written clarification before NEXORA becomes a paid data product.

### 2. Exchange and trading data

Use exchange APIs as **venue-specific observations**, not as a universal price oracle:
- Binance Spot/Futures: tickers, klines, order books, trades, funding and open interest where public endpoints permit.
- Bybit V5: spot/linear/inverse market data and instrument metadata.
- OKX: instruments, tickers, candles, books and funding.
- Kraken: spot asset pairs, tickers, OHLC and order books.
- Deribit: options instruments, index prices and order books.

Normalize venue, instrument, base/quote, contract type, timestamp, sequence/update ID and units. Preserve venue prices separately; calculate any composite only with documented methodology and outlier controls. Do not connect trading, account, withdrawal or signing APIs.

CCXT is a possible implementation library, not a data provider. It can reduce adapter duplication, but direct REST adapters may be smaller and safer for NEXORA's limited required endpoints. Avoid adding a large dependency until the first two venue adapters justify it.

### 3. On-chain and blockchain data

- Etherscan V2: on-demand EVM account/transaction/contract/ABI lookups; API key and free-tier endpoint/chain restrictions apply.
- Alchemy: useful multi-chain RPC and enhanced token/NFT APIs. Its current free plan advertises 30M compute units/month, but each endpoint consumes quota differently.
- Solana JSON-RPC: first-party protocol interface for Solana reads; use public endpoints only at low volume and respect provider limits.
- Helius: optional Solana indexed/enhanced API if its free allowance is available and sufficient.
- Moralis, QuickNode, Bitquery and Blockchair: optional enrichment only after a real quota/terms review. Trials are not production allowances.

Use user-initiated contract/address lookups and caching. Never crawl wallets, scrape explorer pages, or run broad chain scans on a free key.

### 4. DeFi and DEX data

- DefiLlama remains the protocol/TVL/stablecoin/chain baseline. Its free API needs no key, but the old free `/pools` and `/chart/{pool}` yield endpoints are deprecated; current yield endpoints are on the API plan. Do not promise free yield coverage.
- DEX Screener is the preferred pair/pool snapshot discovery adapter. Its reference publishes endpoint-specific rate limits (e.g. 60/minute for profiles/boosts and 300/minute for pair/search routes).
- GeckoTerminal adds broader pool and OHLCV coverage but is beta and currently documents 30 calls/minute.
- The Graph is a targeted subgraph integration, not a single universal API. Each subgraph has its own coverage, indexing lag, schema and access model.
- Bitquery is useful for deep indexed activity but its free access is a short trial/credit allowance, not a sustainable core dependency.

Never equate a boost, ad, liquidity pool, DEX listing or token profile with legitimacy. Record paid promotion signals distinctly.

### 5. NFT data

Start with Alchemy NFT endpoints only for specific user-facing lookups or selected collection snapshots, after terms review. Evaluate Reservoir for marketplace-agnostic listing/order coverage. OpenSea API data must remain disabled for commercial use unless express written permission is obtained. Moralis is a secondary option, not a required dependency.

### 6. News, sentiment and social

- Alternative.me is already integrated as a cached daily index with adjacent attribution.
- CryptoCompare News and CryptoPanic are candidates for headline discovery after reviewing current plans and redistribution terms.
- NewsAPI Developer is development/testing only; it is not a production news feed for a commercial product.
- Reddit requires OAuth and compliance with its API/data rules. Bluesky's open protocol is useful for public-post discovery, but rate limits and use policies still apply.
- Store headline, publisher, canonical URL, publication time, retrieval time, provider ID and permitted metadata. Do not mirror article bodies or user content by default.
- Social metrics are noisy and manipulable. Do not create a sentiment score until bot/spam handling, sampling bias, language coverage and methodology are documented.

### 7. Wallet, security and compliance

**Potential source, currently on hold:** GoPlus documents free API access at 30 calls/minute, but its API licence requires GoPlus branding and restricts direct commercial activities using original API data without express written permission. Do not integrate into a commercial/customer-facing NEXORA feature unless written permission is obtained. If permission is granted later, display source/time/context and never use a binary “safe” badge.

**Other candidates:** Etherscan verified source/ABI data, Alchemy or Helius for scoped wallet data, Chainabuse for reported abuse evidence, Zerion for portfolio enrichment. Each requires a separate access/terms and privacy review.

Security design:
- No wallet private keys, seed phrases, signing or transaction submission.
- Address lookup is read-only and user initiated.
- Distinguish source-reported risk from NEXORA-verified findings.
- A lack of reports is not evidence of safety.
- Store exact chain ID and normalized address; never join by symbol alone.

### 8. Derivatives and macro

Use exchange-native Binance/Bybit/OKX/Deribit public endpoints for funding, open interest, mark/index prices and options metadata where permitted. Defer CoinGlass unless a paid plan is approved; its Hobbyist plan is personal-use, not free commercial access.

Frankfurter is a good free reference for fiat/ECB FX rates. Keep fiat FX separate from crypto spot prices, and show the observation date because ECB reference rates are not real-time trading quotes.

## Implementation waves

### Wave A — low-risk, high-value (current branch status)
1. Existing DEX Screener, GeckoTerminal, Binance Spot and Kraken public ticker adapters are already implemented in `ingest-public-intelligence`; all remain explicitly feature-gated pending terms/display-rights review. Do not duplicate them.
2. A Frankfurter v2 reference-rate normalizer and feature-gated ingestion job have been added. It validates dates/currency pairs/rates, deduplicates observations and labels values as daily reference rates, not executable quotes. The feature flag remains off by default.
3. Bybit and OKX spot ticker normalizers and feature-gated ingestion jobs have been added. They validate provider response status, normalize venue-specific units and deduplicate instruments. Both flags remain off by default pending terms/display-rights review.
4. GoPlus is on hold pending express written permission for commercial use and required branding; free quota alone is insufficient.
5. Provider health and freshness summaries are now calculated from persisted `ingestion_runs` and returned by the protected ingestion function: latest run status, last successful run, age in hours, stale threshold, records discovered/processed/failed, consecutive non-success runs and a bounded latest error. Default freshness threshold is 24 hours; Frankfurter reference rates use 36 hours. This is operational health only, not a data-accuracy, security, licensing or endorsement verdict. The monitor query is read-only and degrades gracefully if history cannot be loaded.

### Wave B — on-demand intelligence
1. Etherscan V2 and Alchemy contract/address lookups.
2. Solana RPC and Helius single-address/transaction lookups.
3. NFT collection metadata via Alchemy, then Reservoir if required.
4. CryptoCompare/CryptoPanic headline discovery after legal/terms review.

### Wave C — opportunity and research coverage
1. Official project announcement feeds, grant programmes, accelerators and hackathons.
2. Primary-source launchpad and token-sale feeds; no generic aggregator is treated as authoritative without corroboration.
3. Testnet lifecycle feeds across EVM and non-EVM ecosystems.
4. Investor/fundraising data from public primary disclosures; no paywalled dataset dependency.

### Wave D — only after sustainable quota or funding
Bitquery, CoinGlass, paid Moralis/QuickNode, paid market-data plans, large-scale historical mirrors and any source whose terms require a commercial agreement.

## Required adapter contract

Every provider adapter should expose:
- `provider_slug`, `endpoint_key`, `record_type`, `external_id`
- `source_url`, `retrieved_at`, `source_updated_at` (nullable)
- `raw_payload` only when retention terms permit
- `normalized_payload` with explicit units and null/missing distinctions
- `attribution_text`, `licence_status`, `terms_reviewed_at`
- `request_cost`, `rate_limit_remaining` when exposed
- `freshness_seconds`, `quality_flags`, `confidence` (never fabricated)
- `run_id`, `status`, `error_code`, `retry_after`

Operational rules:
- Keep all provider keys in Supabase secrets; browser calls go through controlled server endpoints.
- Cache slow-changing catalogues; poll high-frequency market data only when the product needs it.
- Honour `Retry-After`; apply bounded concurrency, response-size limits and exponential backoff.
- Distinguish `0`, `null`, missing, stale and provider-error values.
- Normalize all timestamps to UTC and retain original provider timestamps.
- Do not silently overwrite conflicting observations from different providers.
- Use chain ID + contract address for token identity; symbols are labels, not keys.
- Add tests for malformed payloads, future timestamps, stale observations, duplicate IDs, 429/5xx, oversized bodies and missing fields.
- Do not enable a source publicly until terms, attribution, retention, caching and redistribution rights have been reviewed.

## Official documentation and policy references checked on 3 December 2026

- CoinGecko API plans: https://www.coingecko.com/en/api/pricing
- CoinGecko commercial/Demo licence clarification: https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses
- CoinGecko data attribution guidance: https://support.coingecko.com/articles/4315804955-can-i-use-coingecko-data-and-screenshots-for-my-website-book-etc
- CoinMarketCap API FAQ: https://coinmarketcap.com/api/faq/
- CoinMarketCap pricing and commercial-use scope: https://coinmarketcap.com/api/pricing/
- CoinCap V3 API docs: https://pro.coincap.io/api-docs/
- DefiLlama API docs: https://api-docs.defillama.com/
- DEX Screener API reference: https://docs.dexscreener.com/api/reference
- GeckoTerminal API status/limit: https://support.coingecko.com/articles/6867086195-does-geckoterminal-have-an-api
- Alchemy pricing: https://www.alchemy.com/pricing
- GoPlus rate limits: https://docs.gopluslabs.io/reference/support
- Bitquery API free trial and points: https://docs.bitquery.io/docs/blockchain/introduction/
- CoinGlass plan/usage scope: https://docs.coinglass.com/reference/getting-started-with-your-api
- NewsAPI pricing: https://newsapi.org/pricing
- OpenSea API terms: https://opensea.io/tos
- Blockchair API usage policy: https://github.com/Blockchair/Blockchair.Support/blob/master/API_DOCUMENTATION_EN.md
- CryptoPanic API reference: https://cryptopanic.com/developers/api/

## Branch implementation update — 3 December 2026

GitHub repository discovery now passes through a dedicated conservative parser before candidate ingestion. It rejects malformed repository identities, off-domain or mismatched canonical URLs, forks, archived/disabled repositories, and implausibly future-dated push timestamps; it caps accepted records to the requested page size and normalizes repository identity, topics, activity timestamps and basic engagement counts. Accepted results remain explicitly labelled discovery leads. In particular, GitHub search results do not prove that a grant, airdrop, testnet, accelerator or token launch is live or legitimate.

The parser has fixture coverage for accepted records and each rejection class. This is branch-only code; it does not enable a provider, change production schedules or publish records. GitHub search remains subject to its unauthenticated/authenticated rate limits. The next source-coverage increment should prioritize first-party ecosystem grant-programme feeds and official project announcement sources, rather than treating general repository search as authoritative opportunity data.

## Current status

This plan does not enable any new provider, change any Supabase secret, modify production data, or deploy a function. It guides branch-only implementation and staged review. The existing production backup/restore gate and PR review requirements remain unchanged.
