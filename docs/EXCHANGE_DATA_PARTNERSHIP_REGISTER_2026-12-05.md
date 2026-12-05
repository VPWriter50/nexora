# Exchange & Platform Data Partnership Register

**Research snapshot:** 5 December 2026  
**Purpose:** opportunity and diligence tracker for NEXORA. This is not a statement that any provider has approved NEXORA. No provider has been contacted and no permission has been obtained.

## Status vocabulary

- **Public API available:** endpoint access is technically available; this is not a commercial licence.
- **Internal-only / research-only:** use only within the limits of the current provider terms; do not display to NEXORA users.
- **Written permission required:** obtain a provider-specific agreement before public display, storage, redistribution, derived analytics, AI processing or use in a commercial data product.
- **Partner programme:** referral or co-marketing opportunity; it does not grant market-data rights unless the agreement expressly says so.

## Provider opportunity matrix

| Provider | Data technically accessible | Commercial public display position | Partnership / monetization route | NEXORA action |
|---|---|---|---|---|
| Coinbase Exchange | Products/instruments, ticker, trades, order books, OHLC candles, WebSocket market streams; historical datasets via Coinbase Institutional | Current Market Data Terms limit use to own/entity personal or research purposes and prohibit end-user apps absent separate agreement. Treat as blocked for public NEXORA display until written permission. | Institutional market-data redistribution partner programme; historical datasets and indexed public-chain data discussions. | High-priority data licensing / redistribution inquiry. Ask for startup or research pilot, public display rights, caching, historical retention, derived analytics and territory. |
| Binance | Public market-data-only REST/WebSocket endpoints: exchange information, prices, 24h stats, book ticker, depth, trades, aggregate trades and klines. Public historical files are also published. | Endpoint availability is not permission. Binance's public-data repository terms expressly exclude commercial licensing and require a separate written enterprise data licence for commercial use of those datasets. Confirm API-specific terms before any use. | Affiliate / Referral Pro; eligible affiliates can earn commissions (published maximum up to 50%, subject to tier, region, product and terms). | Separate two tracks: ask for data licensing; assess affiliate eligibility and India/product-region restrictions before promoting. |
| OKX | Public tickers, order books, recent trades, OHLCV, funding rates, index/mark prices, open interest, volatility surfaces and instrument specifications. | Current API Agreement restricts market data to personal, non-commercial use and prohibits third-party display, redistribution, competing data products and commercial AI without prior written consent, including data from unauthenticated endpoints. | Seek a direct institutional/data partnership; affiliate eligibility and regional terms require separate confirmation. | Do not ingest for NEXORA display. Request explicit written licence covering aggregator/analytics use. |
| Kraken | Public REST and WebSocket market feeds: tickers, depth, trades and other public market data; no account required for public endpoints. | Public access confirmed; commercial redistribution rights not established in this review. Do not infer permission. Obtain written terms for display, caching and analytics. | Official affiliate programme supports publishers/media and creators; published page advertises up to 50% on eligible volume, with negotiated terms and approval. | High-priority partnership inquiry: request both data rights and affiliate/media partnership as separate approvals. |
| Robinhood Crypto | Customer-authenticated Crypto Trading API: read products, quotes, account, holdings and orders; trading actions also exist. Official API is available to US Robinhood Crypto customers. | Not a general public exchange feed. Customer/account access is not a licence to aggregate or redistribute Robinhood/customer data. US-only customer availability is a major geographic constraint. | Explore a formal API/platform relationship only; no generally available data redistribution partnership confirmed here. | Do not use customer credentials or account endpoints for public NEXORA data. Ask Robinhood for a formal institutional/API partnership route. |
| Crypto.com Exchange | Exchange API and public market information; affiliate programme documented. | Confirm current API and redistribution terms for the exact product/data before display. | Official affiliate programme for creators/community leaders; published terms say up to 50% of referred trading fees for eligible affiliates. | Consider a media/affiliate relationship and separate data-rights inquiry. |
| CoinGecko | Aggregated exchange and asset market data across major exchanges, including Coinbase, Binance, Bybit and Crypto.com. | Plan-specific licence. Existing NEXORA Demo access was previously recorded as non-commercial; do not use for public commercial display without upgraded rights. | Paid commercial API / Enterprise licensing; exchange data coverage via one provider can reduce integration burden. | Ask for startup/early-stage commercial display pricing and redistribution scope. |
| CoinMarketCap | Aggregated asset/exchange data and market metrics. | Existing NEXORA Basic access rights remain unconfirmed for public commercial display/redistribution. | Commercial API plans and enterprise arrangements; affiliate relationship not assumed. | Obtain written account-specific confirmation before production use. |
| DefiLlama | Protocol, chain, TVL and DeFi ecosystem metrics. | Existing review recorded terms as personal/non-commercial by default; commercial copying/republishing requires permission. | Data partnership or explicit commercial licence request. | Keep existing provider data withheld from public commercial display until rights clarified. |

## What NEXORA could build from these sources

### A. Exchange market intelligence
- Spot and derivatives pair coverage, quote currencies and instrument metadata.
- Price, 24-hour change, volume, trade count and OHLCV.
- Best bid/ask, spread, order-book depth and liquidity concentration.
- Recent trades, buy/sell aggressor indicators and trade-size distribution.
- Funding rates, mark/index prices, open interest and basis (where supported and licensed).
- Exchange-level coverage, listing/delisting events and market availability.

### B. Cross-exchange intelligence
- Same-asset price differences with aligned timestamps and quote currencies.
- Venue liquidity and spread comparison.
- Market fragmentation and depth distribution.
- Outlier detection and source disagreement.
- Data freshness, feed health and confidence indicators.

Cross-venue comparisons, derived metrics and historical retention can themselves be restricted by provider contracts. Permission must cover each operation; do not assume derived analytics are automatically free to publish.

### C. Research and institutional products
- Exchange listing/market coverage research.
- Asset liquidity and venue risk profiles.
- Research reports with source-level citations and methodology.
- API access to NEXORA's own independently produced scores, where the underlying licence permits.
- Institutional dashboards, downloadable reports and data services, subject to separate rights and applicable regulation.

### D. Commercial partnerships beyond data
- Affiliate referrals, where legal and supported in each target country.
- Sponsored educational research, clearly labelled and editorially independent.
- Co-branded research reports and webinars.
- Ecosystem grants, hackathons, developer programmes and startup credits.
- API integration partnerships, launch campaigns and institutional pilot programmes.

## Required rights checklist before activating any provider

Every agreement must be checked for:
1. Public end-user display and commercial SaaS use.
2. Redistribution, sublicensing and downstream customer access.
3. Server-side caching, storage duration and historical archives.
4. Derived metrics, comparisons, charts, rankings and research.
5. AI/ML processing, embeddings, model training and evaluation.
6. Attribution, trademark, logos and required disclaimers.
7. Geographic territories, user types and exchange product coverage.
8. Rate limits, uptime, latency, delayed-data labels and audit obligations.
9. Termination, revocation, deletion and post-termination retention.
10. Fees, minimum commitments, reporting and indemnities.

## Contact sequencing

1. **Coinbase Institutional:** explicit authorized redistribution-partner pathway is published.
2. **Kraken:** affiliate/media partnership is open to publishers and offers direct commercial terms; pair it with a separate data licence request.
3. **Binance:** pursue enterprise data licensing separately from the affiliate programme.
4. **OKX:** request written exception/licence for a commercial analytics platform before any feed integration.
5. **Robinhood:** request institutional/API partnership; do not treat the retail customer API as an aggregator feed.
6. **CoinGecko / CoinMarketCap:** request startup commercial licensing as fallback or consolidated coverage.

## India and compliance

Affiliate availability, product availability and marketing permissions vary by country and product. Binance's affiliate guide identifies restricted territories; confirm current India eligibility and local legal requirements before promotion. Robinhood's crypto API is currently documented for US customers only. Before NEXORA monetizes exchange referrals or offers regulated services, obtain India-specific legal and tax review. This register does not constitute legal advice.

## Evidence sources

- Coinbase Institutional market data and authorized redistribution partners: https://www.coinbase.com/en-in/institutional/market-data
- Coinbase Market Data Terms (updated 7 Aug 2026): https://www.coinbase.com/legal/market_data
- Binance public market-data-only API endpoints: https://github.com/binance/binance-spot-api-docs/blob/master/faqs/market_data_only.md
- Binance public historical-data repository and terms: https://github.com/binance/binance-public-data
- Binance Affiliate Program: https://www.binance.com/en/support/faq/detail/cbf9ab9a11fa44a293d44607803c6c2d
- OKX API Agreement: https://www.okx.com/en-us/help/okx-api-agreement
- Kraken public endpoint examples: https://support.kraken.com/in/articles/360000919986-public-endpoint-examples-you-can-try-them-directly-in-a-web-browser-
- Kraken Affiliate Programme: https://www.kraken.com/affiliate
- Robinhood Crypto Trading API: https://docs.robinhood.com/crypto/trading/
- Crypto.com Exchange Affiliate Programme: https://help.crypto.com/en/articles/6124767-crypto-com-exchange-affiliate-programme
- CoinGecko Exchange Data API: https://www.coingecko.com/en/api/crypto-exchange-data

**No live feeds are enabled by this register.** A provider can move to `approved` only after a signed agreement or explicit written permission is reviewed and recorded in the permission registry.
