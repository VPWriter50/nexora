# NEXORA public data provider rights & attribution matrix

**Review date:** 4 December 2026  
**Repository:** `VPWriter50/nexora` · branch `main`  
**Scope:** Public browser-facing data requests and the public Sources & Credits page. This is an operational risk review, not legal advice or a substitute for provider-specific written permission.

## Executive decision

Do not describe the current external-data dashboard as commercially cleared. The most material issue is the live DefiLlama dashboard: the published terms limit use to personal, non-commercial purposes and prohibit republishing, mirroring, competitive use, and commercial exploitation without prior written consent. The fact that NEXORA calls official public API endpoints does not, by itself, grant permission to republish those responses in a commercial product.

Alternative.me expressly permits commercial display when the source is prominently acknowledged immediately beside the displayed metric. The current dashboard does not visibly place that attribution beside the Fear & Greed value; it only describes the requirement on Sources & Credits. Fix placement before public commercial use.

Frankfurter is an aggregation service for official reference rates. It says it does not own the underlying rates and cannot grant rights the originating institutions have not granted. The applicable originating-source terms therefore need to be checked for the USD/INR pair and any future currencies.

## Provider-by-provider matrix

| Provider / data | Current NEXORA use | Published permission position | Attribution / presentation finding | Operational status |
|---|---|---|---|---|
| **DefiLlama** — protocol TVL, chain TVL, stablecoin supply, daily DEX volume | Direct browser requests to the official public endpoints; displayed as live dashboard cards and tables. | Terms grant a limited personal, non-commercial licence. They prohibit copying, mirroring, competitive use, republication, resale, and commercial exploitation without prior written consent. The official-public-API clause is not a blanket commercial-display licence. | Sources & Credits lists DefiLlama, but a source-page listing does not resolve the underlying commercial/publication restriction. | **RED — hold public/commercial display.** Obtain written permission covering NEXORA's product, display, storage/caching, derived aggregates, and commercial model, or remove/gate the feed before commercial release. |
| **Alternative.me** — Fear & Greed Index | Direct browser request; one value displayed in the Markets & DeFi summary card. | Published API rules allow commercial use if attribution is given; users must not impersonate Alternative.me or create a confusingly similar service. | **Gap:** current metric card has no adjacent linked attribution. Sources & Credits alone is not adjacent to the metric. Add a visible linked credit in the same card, next to the value. | **AMBER — permitted subject to attribution.** Do not treat as cleared until adjacent credit is implemented and checked in browser. |
| **Frankfurter** — USD/INR reference rate | Direct browser request to latest reference rates; displayed in a summary card. | Frankfurter aggregates central-bank and official-institution rates. It explicitly states it does not own the rates and cannot grant rights the underlying provider has not granted. Rates may be delayed, missing, or revised. | Sources & Credits explains that underlying terms apply. The card should also identify Frankfurter and label the figure a reference rate; avoid presenting it as a guaranteed executable FX quote. | **AMBER — source-specific review required.** Check the originating institution's terms for each currency pair used; retain date and source context. |
| **CoinGecko Demo** — token market snapshots | The browser query to `token_market_snapshots` was removed in commit `54365b708e0f6ff76ae2ee808bbe86715a7bdb57`; public token prices, market cap, volume and change are withheld. | Current CoinGecko guidance says the free Demo plan does not include commercial rights. Paid self-serve plans include standard commercial display rights with prominent attribution; redistribution/resale requires separate rights. | Current Sources & Credits text correctly states the Demo restriction. | **RED for Demo public/commercial use — correctly withheld.** Do not restore without a suitable active licence and attribution. |
| **CoinMarketCap Basic** — market comparison/reconciliation | Backend ingestion only; not currently displayed in the public frontend. | Current account/plan-specific display, caching, commercial and redistribution permissions have not been verified for NEXORA's intended use. | Sources & Credits says public commercial display rights remain unconfirmed. | **AMBER/RED — internal only.** Keep out of public UI until current account terms and intended usage are confirmed. |
| **Frankfurter underlying institutions** | Inherited via Frankfurter; not a single provider. | Provider terms differ. Frankfurter's licence page links to institution-specific terms where published; absence of published terms is not a universal grant. | Keep provenance and observation date with each rate. | **AMBER — pair-by-pair review.** |
| **Ethereum Chain Registry** — EVM chain metadata | Public registry data is ingested into NEXORA's database; frontend shows registry metadata. | Repository is MIT-licensed; retain copyright and permission notice. | Sources & Credits identifies the repository and MIT licence. Confirm the notice remains available in the public product. | **GREEN with notice retention**, subject to keeping upstream provenance and validating individual metadata. |
| **GeckoTerminal** — DEX pool discovery | Backend evaluation/ingestion candidate; not a public browser feed. | Public API is beta and rate-limited; public display/commercial redistribution rights were not established in this review. | Sources & Credits correctly says public display remains gated pending rights review. | **AMBER/RED — internal evaluation only.** |
| **Other internal-only providers** — Blockscout, Mempool.space, shared RPCs, governance, official project feeds, The Graph, etc. | Provider records and backend jobs may be active, but current frontend public display is not enabled for these data streams. | Rights, quotas, attribution, or redistribution scope vary and remain provider-specific. | Keep their internal-only status explicit; do not infer public rights from successful API access or a free tier. | **Internal only until separately reviewed.** |

## Required changes before a public commercial release

1. **DefiLlama:** pause public rendering of all live DefiLlama-backed cards and tables unless written permission is obtained. The same review must cover any DefiLlama-derived snapshots already exposed through the public Supabase ecosystem-metrics endpoint; serving a stored copy does not remove the source-rights question.
2. **Alternative.me:** add a visible, linked “Source: Alternative.me” credit immediately beside the Fear & Greed value, then verify it at desktop and mobile widths.
3. **Frankfurter:** retain the “reference rate” wording and observation date; document the underlying central-bank/institutional source for each pair and check its terms before commercial use.
4. **CoinGecko:** keep market metrics withheld while only Demo access is available. A future paid plan must be active and its rights must cover the exact display and retention model; attribution alone does not upgrade Demo rights.
5. **CoinMarketCap and other internal feeds:** keep out of public display until current terms and account entitlements have been verified for the intended use.
6. **Evidence trail:** record the terms URL, review date, applicable plan/account, allowed purposes, attribution wording/placement, retention limits, and any written permission for every provider.

## Browser verification checklist

- Fear & Greed card shows a clickable Alternative.me attribution immediately beside the value.
- USD/INR is labelled as a reference rate, with Frankfurter attribution and observation date.
- No DefiLlama live cards/tables or DefiLlama-derived public snapshots appear until written permission or an approved alternative source is in place.
- No CoinGecko Demo market values appear.
- Sources & Credits matches the providers actually displayed; internal-only providers are not presented as public data feeds.
- Test desktop/mobile layout, upstream timeout/partial failure, empty response, stale values, and attribution link targets.

## Primary sources reviewed

- DefiLlama Terms of Use: https://defillama.com/terms
- Alternative.me Fear & Greed API rules: https://alternative.me/crypto/fear-and-greed-index/
- Frankfurter licence and underlying provider terms: https://frankfurter.dev/license/
- CoinGecko commercial vs custom licensing (updated 23 November 2026): https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses
- CoinGecko API terms: https://www.coingecko.com/en/api_terms
- Ethereum Chain Registry: https://github.com/ethereum-lists/chains

**Limitations:** This review covers the public frontend paths inspected on 4 December 2026 and the provider records available in NEXORA's database. It is not a full audit of every upstream field, historical ingestion record, contract, jurisdiction, or account-specific plan. Terms can change; re-check before launch.


## Implementation follow-up — 4 December 2026

**Frontend commits:**
- `4eb33d8b5598f24002ee2ac4d7c170d2d1f36b70` — gated unapproved DefiLlama metrics and added adjacent reference-source links.
- `7276693294497fa0717916654ffefff032f503eb` — clarified the ecosystem TVL table's withheld status.

Completed in the public frontend:
- Removed all direct DefiLlama API requests from the browser.
- The Markets & DeFi page now displays protocol count, chain TVL, stablecoin supply, DEX volume and protocol/chain tables as withheld pending permission.
- Removed the public browser query to `ecosystem_metrics_snapshots`; historical ecosystem TVL values are no longer exposed through the public ecosystem table. Ecosystem registry metadata remains available.
- Kept the backend snapshots and ingestion untouched.
- Added a linked Alternative.me source credit immediately below the Fear & Greed value.
- Added a linked Frankfurter licence/source credit immediately below the USD/INR reference value.
- Updated the overview and Markets & DeFi explanatory copy to distinguish approved reference feeds from withheld DeFi data.

**Source-level verification against the committed GitHub file:**
- No direct `api.llama.fi`, `stablecoins.llama.fi`, or `pro-api.llama.fi` browser endpoint remains.
- No public browser fetch to `ecosystem_metrics_snapshots` remains.
- No CoinGecko `token_market_snapshots` browser request has been reintroduced.
- Alternative.me and Frankfurter links are present within their respective metric cards.
- Ecosystem and token registry queries remain present.

**Not yet performed:** deployed browser testing, Cloudflare deployment, legal review, written provider permission, or any Supabase database changes. The current code is committed on GitHub but the deployed preview may still serve the previous version until a deployment occurs.


A final Sources & Credits clarification was included in frontend commit `a250caf24aa3859fe498c3825f6b8c6f38a13469`: the DefiLlama entry now describes it as a documentation/methodology reference and explicitly states that NEXORA's public display is disabled pending written permission. The terms link points directly to DefiLlama's Terms of Use.
