# NEXORA — Free Data Source and Support Programme Strategy

**Research snapshot:** 5 December 2026  
**Primary objective:** free or sponsored data access with explicit rights for NEXORA's intended use.  
**Secondary objectives:** technical mentorship, developer support, affiliate income, startup credits, grants, accelerator/incubator support and pre-seed funding.

## 1. Data access targets

| Source | What it can contribute | Access economics | Rights position / next step |
|---|---|---|---|
| Google Cloud Blockchain RPC | Ethereum mainnet/testnet JSON-RPC and WebSockets during public preview | Google describes the preview as free, with published throughput limits; confirm current quotas and any billing conditions | Preview terms and commercial/public display, caching, retention and derived-use rights remain unapproved; confirm before use. |
| AWS Public Blockchain Data | Daily Parquet datasets for Bitcoin, Ethereum, Aptos, Arbitrum, Base, BNB Chain, Cronos, Provenance, Stellar, TON and XRP Ledger | Bucket access is described as free and does not require an AWS account; downstream query compute/storage can still cost | Dataset registry links a licence, but that alone does not establish each data contributor's commercial display/redistribution rights. Request dataset-level confirmation from AWS and maintainers. |
| Castle Labs | 29 curated datasets; 22 keyless JSON APIs | Free to query as published | Their stated terms allow attributed citation of individual figures, not bulk dataset copying/redistribution. Use for linked research references only; no bulk ingestion/mirroring. |
| DefiLlama | TVL, chains, stablecoins, DEX volumes, fees and revenue | Public endpoints | Existing NEXORA use is not blanket commercial permission. Obtain written rights for public display, caching, history and derived analytics. |
| Alternative.me | Fear & Greed Index | Public API | Reconfirm terms and attribution for commercial public dashboard. |
| Frankfurter | Reference FX rates | Free public API without key | Reconfirm current terms, preserve source and rate date, label as reference FX only. |

The machine-readable registry is `data-sources/catalog.json`. It is deliberately fail-closed: no source is approved for commercial display or redistribution by virtue of appearing in the catalogue.

## 2. Startup infrastructure and mentorship opportunities

### AWS Activate Founders
- Official page: https://aws.amazon.com/startups/credits/
- AWS describes a self-funded Founders route with an initial USD 1,000 in credits; selected participants may qualify for up to USD 5,000.
- The application requires a fully functioning company website, a startup founded within the last 10 years, self-funded status and a new-to-Activate condition.
- Portfolio credits require an Activate Provider organisation ID; that is a later route after accelerator/VC affiliation.
- NEXORA is not incorporated. Confirm whether AWS will accept an unincorporated founder-led project before submitting. Do not represent NEXORA as a registered company.
- Potential benefit: infrastructure runway, not exchange market-data rights.

### Google for Startups Cloud Program
- Official page: https://cloud.google.com/startup
- Google describes a Start tier for pre-funded builders/new Google Cloud customers and funded tiers for pre-seed to Series A companies.
- The current application guidance requires an active business website, business email matching the website domain, and a billing account ID. The Start tier is described for founders with a working MVP, clear business model and plans to seek venture funding.
- NEXORA's temporary Proton address does not match the NEXORA website domain, and NEXORA is not yet incorporated. This is a poor immediate application fit; revisit after official domain email and company setup, and confirm eligibility.
- Google excludes cryptocurrency mining and certain token-distribution activity contrary to local rules; NEXORA must describe itself accurately as an intelligence/research product, not a mining business or token issuer.

### Microsoft for Startups
- Official eligibility: https://learn.microsoft.com/en-us/azure/signups/startup-help
- The published criteria require a privately held, for-profit company developing a software product/service. The guidance also excludes cryptocurrency mining.
- Because NEXORA is not incorporated, do not submit an application claiming company status. Revisit after incorporation and eligibility review.

### Cloudflare for Startups
- Programme page: https://www.cloudflare.com/forstartups/
- Third-party programme directories report partner/referral gating for larger credit tiers. Confirm current eligibility directly with Cloudflare; existing Cloudflare account ownership or Pages usage does not automatically mean startup credits are available.
- Ask about bootstrapped founder eligibility, partner referral, Workers/R2/Pages credits and office hours.

### Alchemy Startup Program
- Official page: https://www.alchemy.com/startup-program
- Published benefits include Alchemy credits, $5,000 AWS credits, dedicated engineering support, onboarding, and introductions to VCs, accelerators and chain partners.
- The FAQ says bootstrapped teams building onchain can apply; approval is qualified and discretionary.
- NEXORA is a research and intelligence product, not necessarily an onchain application. Ask whether its use of blockchain data APIs qualifies before making any claim that it is building a dapp.
- Strong fit for infrastructure credits and mentorship; it does not automatically grant rights to redistribute Alchemy or upstream provider data.

### QuickNode Startup Program
- Official page: https://www.quicknode.com/startup
- Published benefits include credits/discounts, personalized technical support, community/networking, strategic collaboration and potential QuickNode Ventures opportunities.
- Credits are limited to QuickNode self-service tiers; previous QuickNode credit redemptions and Series A+ status are stated exclusions.
- Apply only if NEXORA can substantiate its use case and is eligible as a new startup/customer. Confirm whether an unincorporated founder-led project can apply.
- Strong fit for multi-chain RPC and indexed blockchain access; provider terms still govern data use and redistribution.

### The Graph Grants
- Official page: https://thegraph.com/grants/
- Grants support protocol, tooling, Subgraph/Substreams data services, dapps and community/education work. Individuals and open-source projects may be eligible; no technical founder requirement is stated for every grant category.
- The current public page shows no open RFPs at the time of research, but it provides a general grants route.
- Best proposal angle: build an open-source, well-documented Subgraph/Substreams-powered research data service that contributes to The Graph ecosystem. A generic request for free data without ecosystem contribution is weaker.
- Funding is competitive and discretionary; grant acceptance is not assumed.

### Base Batches — monitor future cohorts, not an immediate application
- Official programme: https://brand.base.org/batches
- The page describes a virtual accelerator with a potential $100,000 investment, dedicated advisor, expert support and investor showcase for selected teams.
- The listed Batch 004 application window closed on 10 September 2026. Do not apply to that closed cohort.
- The programme seeks teams committed to Base as their default implementation. NEXORA's current multi-chain, exchange-neutral scope makes this a strategic fit question; do not promise Base exclusivity merely to qualify. Monitor future cohorts only if the product roadmap genuinely prioritises Base.

## 3. Prioritised execution order

1. Request AWS Public Blockchain Data contributor/usage clarification and dataset-specific terms; evaluate Google Cloud Blockchain RPC preview as a low-cost read-only development route after reviewing terms.
2. Ask Coinbase Institutional and Kraken for a sponsored pilot and explicit data rights; keep exchange licensing separate from affiliate eligibility.
3. Ask Binance and OKX for limited startup pilots and written commercial permissions.
4. Request DefiLlama clarification for NEXORA's precise public-facing use.
5. Use Castle Labs only for attributed individual figures and links under its stated restrictions.
6. Prepare AWS Activate Founders eligibility check; do not apply until the company/website criteria are honestly satisfied.
7. Defer Google and Microsoft applications until the domain, incorporation and programme eligibility blockers are resolved.
8. Explore Cloudflare startup credits through a recognised accelerator/partner route.

## 4. Outreach posture

NEXORA should lead with the value exchange: a carefully scoped pilot, attribution, feedback, transparent data lineage and a clear path to a commercial licence if the product gains traction. Ask first for free/sponsored data access, then technical mentorship and credits. Affiliate and funding requests should be secondary and directed to the correct teams.

Do not disclose personal financial hardship. The project-level disclosure is: founder-led, bootstrapped, pre-revenue, in development, not incorporated and no external capital raised. Reconfirm before each application.

## 5. Non-negotiable rights checklist

Before any source is activated, record written permission or a clear applicable licence for:
- commercial use and end-user public display;
- redistribution or onward transmission;
- caching, retention and historical storage;
- derived analytics, charts, comparisons and rankings;
- AI/ML processing and third-party processors;
- attribution, branding, territories, customer types and rate limits;
- deletion, termination, renewal, fees and audit obligations.

An API key, free tier, public S3 bucket, affiliate acceptance or accelerator membership is not a data redistribution licence.

## 6. Evidence and limitations

This document is a research and prioritisation record, not a legal opinion or confirmation of acceptance. Provider terms and startup-programme eligibility can change. The founder must review current terms and any application declarations before submission.


## 2026-12-05 data-first build update

- AWS registry inventory refreshed to 14 datasets: Bitcoin, Ethereum, Aptos, Arbitrum, Base, BNB Chain, Cronos, Hyperliquid, Lighter Core, Lighter on Robinhood Chain, Provenance, Stellar XDR, TON and XRP Ledger. Maintainers differ by dataset; see `data-sources/catalog.json`.
- AWS registry describes compressed Parquet data with daily date partitions. The Bitcoin/Ethereum documentation describes blocks and transactions, plus Ethereum logs, token transfers, traces and contracts. This does not establish commercial/public display rights. The AWS sample repository licence must not be assumed to cover every third-party dataset.
- Google Cloud Blockchain RPC official product page currently describes Preview as $0, with up to 100 requests/second and 1 million requests/day. The official documentation says Ethereum is the first supported chain and Preview is subject to Pre-GA terms. Treat as a development RPC candidate, not a redistributable data feed.
- New canonical on-chain observation envelope and deterministic quality checks are implemented under `data-sources/chain-observation.mjs`; tests are included. No network fetch, raw-data storage or provider activation is part of this change.


### AWS/Google technical caveats confirmed against official documentation

- The AWS registry now lists 14 dataset entries and names the maintainers individually. The detailed field schema linked from the AWS sample documentation covers Bitcoin and Ethereum, not every recently added third-party dataset. NEXORA must not assume a shared schema across all 14.
- AWS's 2022 technical blog explicitly describes the Bitcoin/Ethereum public datasets as experimental and not recommended for production workloads. NEXORA's mapper is therefore an offline schema exercise only; any production-quality use requires fresh confirmation from AWS and maintainers.
- The documented Ethereum schema uses floating-point `double` for some value fields (including transaction and token transfer values). The new mapper intentionally does not convert these values into exact integer token amounts. Precision-sensitive metrics need a source that provides raw integer quantities or a verified lossless representation.
- Google Cloud Blockchain RPC's official Preview is $0 with published quotas of 100 requests/second and 1 million requests/day per project. It is subject to Pre-GA terms; Ethereum is the first supported chain. This is a read/write RPC service, not a bulk historical dataset licence or permission to redistribute returned chain data.
