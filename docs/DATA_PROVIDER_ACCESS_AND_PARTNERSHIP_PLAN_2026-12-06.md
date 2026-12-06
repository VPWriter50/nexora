# NEXORA — Free Data Access & Provider Partnership Plan (2026-12-06)

## Purpose

Build a credible, source-backed crypto intelligence product with a ₹0 infrastructure and data budget. Prioritise providers that can support development, open research, ecosystem participation, grants, or a written data partnership. Do not infer public display, storage, redistribution, resale, or commercial rights from the existence of a free API key.

This is a planning document. No provider has been contacted, no application has been submitted, and no new data feed has been activated.

## Current credentials and access

| Provider | Current setup | Next safe action | Not yet established |
|---|---|---|---|
| Etherscan | Existing chain-catalog sync function and stored chain snapshots; an API key secret is reported configured but its value has not been read | Keep authenticated API calls and any expansion/publication of Etherscan-derived catalogue data paused; seek written permission for NEXORA's exact research, storage, AI-processing, display and commercial use | Written permission under current API and general terms; a free-tier key does not establish product rights |
| The Graph | Gateway probe/snapshot functions and bounded historical sample snapshots exist; provider remains inactive behind a code/configuration gate | Keep provider inactive; seek written permission for NEXORA's intended customer-facing product, retention, derived analytics, AI workflows and redistribution before any activation or scheduled feed | Written permission under Gateway terms; grant or credits do not automatically grant data-republication rights |
| CoinPaprika | Free plan considered; no NEXORA provider registration or Edge Function found in the read-only audit | Do not call or integrate the Free plan for NEXORA; seek a suitable commercial licence only if future funding permits | Free tier is personal-use-only; customer-facing redistribution requires Enterprise / written licence |
| CoinGecko | Provider registered active; market sync and stored snapshots exist | Do not infer rights from existing snapshots or Demo access; obtain account-specific written confirmation of commercial display, caching, retention and export rights before expanding customer-facing use | Exact rights for the current account/plan and intended NEXORA audience; redistribution/export rights |
| CoinMarketCap | Provider registered active; market sync and stored snapshots exist, with unmatched/ambiguous assets in the latest run | Do not infer rights from existing snapshots or API access; obtain written confirmation of commercial display, end-user eligibility, caching, retention and export rights before expanding customer-facing use | Whether NEXORA's intended audience and workflow satisfy the applicable plan terms; redistribution/export rights |

**Security:** never put provider keys in `index.html`, browser bundles, GitHub, public logs, issue comments, screenshots, or this document. Supabase secrets are not evidence of a working integration. Do not expose key values when checking Edge Function configuration.

## Provider priority and approach

### Tier 1 — highest-priority conversations

| Provider | Why NEXORA should approach | Specific request |
|---|---|---|
| CoinGecko / GeckoTerminal | Broad market and on-chain coverage; recognised industry data provider | Startup/early-stage data access programme, API credits, research partnership, attribution-approved public display, and written terms for caching/derived metrics |
| CoinMarketCap | Widely recognised market-data brand and ecosystem visibility | Developer/startup support, free-tier product-use clarification, listing/data partnership, and written rights for NEXORA's intended user experience |
| The Graph Foundation | Directly relevant to indexed blockchain data and open data services | Ecosystem grant, subgraph credits/support, technical mentorship, and collaboration around open-source research/data tooling |
| Etherscan | Essential Ethereum explorer and API provider | Founder/startup developer support, rate-limit accommodation, research use permission, and written public display/commercial-use clarification |

### Tier 2 — technical infrastructure and analytics

| Provider | NEXORA fit | Request |
|---|---|---|
| Alchemy | Multi-chain RPC and developer infrastructure | Free startup credits, technical support, and RPC-only development access; do not treat RPC access as permission to redistribute upstream datasets |
| Dune | On-chain analytics and research dashboards | Community/research collaboration, query credits, and explicit terms for embedding or redistributing dashboard/query results |
| DefiLlama | DeFi protocol and TVL metrics | Written permission for specific fields, storage, display, caching, and derived calculations before reactivation |
| Chainstack / Helius | Additional EVM / Solana infrastructure | Free developer quota or credits, scoped to development and testing |
| Messari / Coin Metrics | Research-grade asset and network data | Research collaboration, sponsored access, educational/non-commercial dataset access, or a narrowly scoped data licence |

## Rights and use classification

Use the following four-way separation for every source and endpoint:

1. **Internal development:** test response parsing, error handling, and local fixture generation only where the provider's terms permit it.
2. **Public display:** showing a value, chart, or claim to unauthenticated or authenticated users. Requires an explicit plan right or written permission, including attribution rules.
3. **Commercial product use:** charging for NEXORA or operating it as a business. A general API key or attribution requirement does not itself grant this right.
4. **Redistribution / resale:** letting users download, query, export, reuse, or obtain a reusable copy of provider data. This commonly requires separate custom rights.

A provider can allow public display but prohibit redistribution. A provider can permit commercial use but limit the audience to non-commercial end users. Review the actual agreement and exact NEXORA user experience before release.

## Findings from current provider documentation

### CoinGecko

- The Demo API is not a commercial licence; attribution does not grant commercial rights.
- Paid self-serve plans include standard commercial rights for integrated customer-facing products with attribution, but do not automatically include data redistribution, API resale, or syndication.
- Custom redistribution/reseller rights require a separately agreed licence.
- CoinGecko accepts partnership and collaboration requests case by case.

References:
- https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses
- https://support.coingecko.com/articles/7626568121-how-can-i-submit-my-interest-in-partnership-and-collaboration-with-coingecko
- https://www.coingecko.com/en/api/contact

### CoinMarketCap

- Its API FAQ describes a free Basic tier and a keyless public API for prototyping and limited endpoints.
- Its pricing page describes Basic commercial-use rights but also restricts the use to an integrated product and specifies non-commercial personal use by end users. Do not assume this is suitable for a commercial NEXORA audience without written clarification.
- The same terms prohibit standalone data/API redistribution or resale.

References:
- https://coinmarketcap.com/api/faq/
- https://coinmarketcap.com/api/pricing/
- https://coinmarketcap.com/legal/pro-api-terms-commercial/
- https://coinmarketcap.com/request/

### Etherscan

- The API Terms last updated 15 June 2026 restrict commercial use, redistribution, data collection, and use of API data/output to build competing products without prior written consent.
- The general terms also include broad restrictions around automated collection and AI/ML/dataset use. NEXORA is a crypto-intelligence platform, so it must obtain written permission for its exact use case before any authenticated API calls, ingestion, AI processing, public display, or commercial product integration.
- Etherscan's free-tier call allowance and API key do not override these licence restrictions.
- Etherscan identifies `[email protected]` as the permission contact.
- Until written approval is received, do not call authenticated endpoints or extend the existing chain-catalog ingestion. Use synthetic fixtures and independently licensed alternatives.

Reference:
- https://etherscan.io/apiterms

### The Graph

- The Graph Gateway Terms grant a limited right to access and use the Gateway for internal business purposes and restrict redistribution, sublicensing, third-party benefit, and building competing products/services without the relevant permission.
- NEXORA is a customer-facing crypto-intelligence product; do not assume the standard Gateway terms permit this use. Obtain written permission for NEXORA's intended product, data display, retention, derived analytics and AI workflows before activating or scheduling any feed.
- The Graph Grants programme supports protocol, tooling, subgraph, data services, dapps, dashboards, and community growth. A grant is a funding/support route, not automatic permission to republish third-party data.

References:
- https://thegraph.com/grants/
- https://thegraph.com/docs/en/gateways/subgraphs/ecosystem/collaboration/

### Dune

- Dune's pricing page identifies data licensing and redistribution as internal-use-only on standard plans, with custom commercial licensing for broader use.
- Do not embed, export, or expose query results as a NEXORA data service without confirming the licence.

References:
- https://dune.com/pricing
- https://dune.com/contact

CoinPaprika is not a viable zero-cost NEXORA product data source under its current Free licence. Do not make API calls for NEXORA's commercial product work under that tier. The provider states that Free is personal-use-only, paid Starter–Ultimate plans allow internal commercial use, and customer-facing redistribution requires Enterprise licensing.

## Suggested first outreach sequence

1. **The Graph Foundation:** lead with open-source data services, public-good research, subgraph tooling, and a grant/support request.
2. **CoinGecko:** ask for an early-stage partnership, sponsored API credits, and a written licence path that matches the intended NEXORA product.
3. **Etherscan:** ask for permission and startup support for an evidence-first Ethereum research interface.
4. **CoinMarketCap:** ask for clarification of free-tier commercial-use and end-user conditions before implementation.
5. **Dune / DefiLlama:** ask for scoped research collaboration and explicit display/redistribution terms.

Do not send generic "free API please" requests. Each message should contain:
- One-sentence NEXORA description and current development stage.
- Exact dataset/endpoints needed and expected request volume.
- Intended users and whether the product will be free, paid, or grant-funded.
- Whether data will be shown as on-screen values, charts, research reports, exports, or an API.
- Caching/retention and attribution plan.
- A request for a sponsored/free startup allocation or a written permitted-use arrangement.
- A link to the working preview and a short product brief only after preview QA is complete.

## Technical rollout gates

No provider feed is activated until all gates pass:

- [ ] Provider and endpoint are documented with official terms URL and review date.
- [ ] Exact plan and quota are recorded; no paid trial or auto-billing is enabled.
- [ ] Rights are mapped separately for development, storage, public display, commercial use, and redistribution.
- [ ] Secret is stored server-side only; no value appears in logs or browser assets.
- [ ] A single read-only connectivity test succeeds without mutating production data.
- [ ] Response schema, pagination, timestamps, chain identifiers, units, and rate-limit behavior are validated.
- [ ] Data provenance and attribution are stored with each observation.
- [ ] Deduplication, staleness, and failure handling are tested with local fixtures.
- [ ] Release gate confirms the exact intended use is allowed.
- [ ] Public display or commercial release is approved separately.

## Zero-cost development fallback

When provider terms do not permit product use, NEXORA can still progress through:
- Local synthetic fixtures, clearly labelled as synthetic.
- Open-source parsing/decoding libraries and locally run tests.
- Public chain data obtained through self-hosted/local nodes where feasible and legally appropriate.
- Source links and manual research records collected with provenance.
- Open datasets with explicit licences and compatible attribution.
- Provider partnership/grant requests before scaling.

The product must never represent synthetic fixtures as live data, unverified research as confirmed facts, or restricted provider data as cleared for commercial use.

## Decision

The best path is a **permission-first hybrid**: develop provider-neutral adapters with synthetic/local fixtures and genuinely compatible open datasets; prioritise written permission and grant/community conversations with The Graph and Etherscan, and licensing clarification with CoinGecko/CMC; publish only data for which NEXORA has a documented right to do so. CoinPaprika Free is personal-use-only and is not a suitable NEXORA product source. Etherscan and The Graph must remain gated pending written approval for this specific product category. This keeps the project moving without creating a hidden future licensing liability.
