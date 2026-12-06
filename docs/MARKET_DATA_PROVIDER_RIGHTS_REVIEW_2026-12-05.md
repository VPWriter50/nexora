# NEXORA Independent Market-Data Provider Rights Review — 2026-12-05

Status: **No reviewed free exchange/provider feed is approved for public NEXORA redistribution on the evidence checked.**
Scope: public terms and official documentation review only. No API calls, ingestion, production changes, provider contact, or deployment.

## Executive decision

Do not replace TradingView with another public endpoint merely because it is unauthenticated or free. The reviewed providers either restrict use to personal/internal purposes, prohibit redistribution/customer-facing display, or require prior written permission / a separate data agreement.

For NEXORA's intended public crypto-intelligence product, the next safe route is:
1. Request written product-specific permission from a short list of providers.
2. In parallel, build market UI as a provider-neutral, source-attributed interface with a withheld-data state.
3. Keep first-party research, project metadata, evidence, and ecosystem intelligence separate from licensed exchange market data.
4. Do not cache, transform, aggregate, display, or train models on a provider's data unless the applicable agreement explicitly permits that exact use.

## Provider findings

| Provider | Official terms/documentation finding | NEXORA disposition |
|---|---|---|
| CoinPaprika | Free tier is personal use only. Paid self-serve plans are for internal commercial use; customer-facing display/redistribution requires Enterprise and a negotiated contract. Attribution is required. | Not a free public-product source. Request Enterprise quote/permission only if later funded. |
| Kraken | Public REST endpoints provide market data without an account, but Kraken's API documentation says prior permission is required for certain uses, including non-personal commercial use of public market data. It directs applicants to marketdata@kraken.com. | Best initial permission-request candidate; no use until written permission is received. |
| Coinbase Exchange | Market Data Terms license data for personal or research purposes within the user/entity and state it may not be used to build an application for end users outside the entity without prior written consent. Coinbase identifies authorized redistribution partners and invites prospective partners to contact its team. | No public NEXORA display absent written consent / partner arrangement. |
| OKX | API Agreement restricts market data to personal, non-commercial trading/account purposes; prohibits publishing, displaying, redistribution, competing data products and commercial AI use without prior written consent. Public unauthenticated endpoints are subject to the same restrictions. | Exclude unless written permission specifically covers NEXORA. |
| DefiLlama | Terms permit personal, non-commercial access by default and prohibit republishing/reselling or commercial copying/harvesting without prior written consent. Use of the official public API is distinguished from scraping, but that is not a blanket commercial redistribution licence. | Existing ingestion does not establish public display rights. Obtain written dataset/use approval before product exposure. |
| CoinGecko | Existing NEXORA registry records the current Demo key as non-commercial and attribution-required. | Not approved for a commercial public product on the current plan. |
| CoinMarketCap | Existing NEXORA registry records commercial display/redistribution status as pending account-specific confirmation. | Keep withheld pending written confirmation of the actual account plan and intended use. |
| DEX Screener | Existing NEXORA registry records the provider as inactive due to competitor/product restriction pending permission or revised licence. | Exclude pending written permission. |
| CryptoCompare / CCData | Published API licence describes an internal-use-only licence and restricts use in connection with commercial products/services, subject to applicable selected-data terms. | Not an assumed public-display source; obtain a product-specific agreement. |

## Recommended permission outreach order

### 1. Kraken
Contact: marketdata@kraken.com (identified in Kraken API documentation).
Ask for a written licence covering:
- A public crypto research/intelligence web application operated by NEXORA.
- Display to unauthenticated and authenticated end users globally.
- Free launch and future subscription/ad-supported monetization.
- REST ticker, OHLC, trades and/or order-book fields requested, with exact endpoint list to be finalized.
- Whether derived metrics, cross-exchange comparisons, historical storage, caching, attribution and API response transformation are permitted.
- Rate limits, territories, retention, security and any exchange-specific branding requirements.

### 2. Coinbase
Use Coinbase Institutional / Market Data contact route to ask about authorized redistribution-partner status or a direct licence. The standard Market Data Terms are not sufficient for NEXORA's customer-facing use.

### 3. DefiLlama
Request explicit written consent for the exact official API datasets and intended public product display. Confirm whether derived analytics, persistent storage, attribution, commercial use and global end-user access are covered.

### 4. CoinPaprika / CoinMarketCap
Request a quote or written account-specific clarification that expressly includes customer-facing display and redistribution. Internal-use commercial access is not enough.

## Provider-neutral product architecture (design only; not deployed)

The frontend should depend on a NEXORA-owned normalized response contract, not on a provider's raw API schema:

- asset_id — NEXORA stable asset identity.
- symbol, name — NEXORA asset metadata where independently sourced.
- source_id, source_label, source_url — only for an approved source.
- metric_key, metric_value, quote_currency.
- observed_at, received_at, age_seconds.
- freshness_state: fresh, delayed, stale, missing, withheld.
- licence_scope — internal control metadata, never presented as a legal conclusion to users.
- attribution_text, attribution_url — populated only as required by the applicable agreement.
- methodology_version and quality_state for NEXORA's own processing.

Controls:
- Keep provider secrets server-side.
- Enforce source-specific permissions at ingestion and response time.
- Do not return raw provider payloads by default.
- Do not blend sources unless each agreement permits comparison/aggregation.
- Do not train or evaluate AI models on provider data unless the agreement expressly covers it.
- Record source timestamps; never label delayed data as live.
- Retain a fail-closed withheld state when rights, freshness, or provenance are unresolved.
- Keep licensing evidence and review dates in the provider registry.

## Safe work that can proceed without market-feed rights

- Build the markets page shell, chart containers and empty/withheld/loading/error states.
- Display NEXORA-owned research coverage, evidence quality, project/funding coverage and ecosystem-level research insights, without implying they are exchange quotes.
- Define asset identity mapping and provider adapters as interfaces only; do not connect restricted endpoints.
- Improve market-data provenance, freshness and reconciliation documentation.
- Prepare provider-specific permission requests; do not send them without an authorized contact channel and user approval.

## Source register

- CoinPaprika plans and licensing: https://coinpaprika.com/api/ and https://coinpaprika.com/api/licensing
- Kraken public API use guidance: https://docs-legacy.kraken.com/api/docs/guides/global-intro/
- Coinbase Market Data Terms: https://www.coinbase.com/legal/market_data
- Coinbase institutional market data / redistribution partners: https://www.coinbase.com/en-in/institutional/market-data
- OKX API Agreement: https://www.okx.com/en-gb/help/okx-api-agreement
- DefiLlama Terms: https://defillama.com/terms
- CryptoCompare API Licence Agreement: https://www.cryptocompare.com/api-licence-agreement/

## Explicit non-actions

No provider was contacted. No permission was requested or granted. No market API was called. No data was ingested, cached, transformed or displayed. No Supabase grants, policies, schema, Edge Functions, secrets or schedules were changed. No merge or Cloudflare deployment was performed.

This is a technical rights-screening summary, not legal advice or a substitute for provider-specific written agreements.
