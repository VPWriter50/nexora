# NEXORA — Free Data Source and Support Programme Strategy

**Research snapshot:** 5 December 2026  
**Primary objective:** free or sponsored data access with explicit rights for NEXORA's intended use.  
**Secondary objectives:** technical mentorship, developer support, affiliate income, startup credits, grants, accelerator/incubator support and pre-seed funding.

## 1. Data access targets

| Source | What it can contribute | Access economics | Rights position / next step |
|---|---|---|---|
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

## 3. Prioritised execution order

1. Request AWS Public Blockchain Data contributor/usage clarification and dataset-specific terms.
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
