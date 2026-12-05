# NEXORA Provider Onboarding & Partnership Operations

**Status:** operational specification; no provider application submitted, no provider contacted, no permission obtained, no feeds connected.

## Provider lifecycle

`discovered → diligence → outreach_ready → outreach_sent → response_received → agreement_review → approved → integration_enabled`

Terminal/exception states: `rejected`, `suspended`, `expired`, `withdrawn`.

No provider can move to `approved` based on public endpoint availability, affiliate acceptance, a verbal conversation, or a marketing partnership. Approval requires an executed agreement or explicit written permission that covers NEXORA's exact use.

## Separate approvals

Maintain independent decisions for:
- Market data rights: internal research, public display, commercial use, redistribution.
- Data operations: caching, historical retention, latency/freshness, rate limits.
- Derived use: comparisons, aggregation, rankings, charts, derived analytics.
- AI use: embeddings, summarization, model training/evaluation and third-party processors.
- Branding: logos, names, attribution and co-marketing assets.
- Affiliate programme: eligibility, territories, approved placements, disclosures, payouts and local advertising rules.

An affiliate approval does not approve market data. A data licence does not approve affiliate promotion.

## Minimum onboarding evidence

1. Legal provider name and contracting entity.
2. Official API/product and current terms URLs.
3. Provider-specific technical docs and supported market/data categories.
4. Named provider contact and written response.
5. Signed agreement or explicit written permission.
6. Rights matrix mapped to permission-record scopes and metrics.
7. Territories, customer types and prohibited use.
8. Rate limits, uptime, data latency and attribution.
9. Retention/deletion and termination obligations.
10. Commercial costs, minimums, reporting and renewal dates.
11. Internal reviewer and review timestamp.
12. Test fixture, security review and CI pass before enabling an adapter.

## Integration activation gates

- Provider status is `approved`.
- Permission record validates and is unexpired.
- Exact metric, territory, user type and intended operation are within scope.
- Secret is stored server-side only (never in browser bundles or Git).
- Adapter maps source fields to NEXORA's normalized envelope.
- Adapter test suite covers malformed, delayed, stale, missing, revoked and out-of-scope data.
- Attribution is rendered as required.
- No persistence or derived analytics unless expressly permitted.
- Feature flag remains off until legal/technical reviewer signs activation.

## Current implementation

- `market-data/providers.json`: provider catalogue and current unapproved states.
- `market-data/permission-record.schema.json`: permission evidence schema.
- `market-data/contract.mjs`: permission and observation validation.
- `market-data/adapter.mjs`: provider-neutral adapter boundary; no network requests.
- `market-data/contract.test.mjs`: test suite.
- All providers default to `disabled`.

## Outreach order

1. Coinbase Institutional: ask about authorized redistribution partner onboarding and a no-cost/low-cost startup pilot.
2. Kraken: apply for creator/media affiliate programme separately; ask for a distinct market-data licence.
3. Binance: ask for enterprise data licensing; submit affiliate application only after India eligibility and promotion rules are confirmed.
4. OKX: request written permission for commercial display and analytics before technical activation.
5. Crypto.com: affiliate application and data licence are separate.
6. Robinhood: ask for a formal platform/institutional relationship; its retail customer API is not a general exchange feed.
7. CoinGecko / CoinMarketCap: request startup commercial pricing and precise display/redistribution rights.

## Outreach rules

- Do not claim NEXORA has users, revenue, incorporation, funding, exchange partnerships or licences unless verified.
- Describe NEXORA accurately as a founder-led product in development / private pilot stage.
- Request free pilot access or startup credits, but offer paid options if no-cost access is unavailable.
- Disclose the project stage accurately: founder-led, early prototype/development, bootstrapped, pre-revenue and no external funding raised (reconfirm before each submission).
- It is appropriate to ask about pre-seed investment, grants, accelerators, incubators, sponsored pilots and in-kind API/cloud credits. Direct investment questions to the provider's venture or ecosystem team where appropriate.
- Do not disclose the founder's personal financial hardship or imply that a provider must rescue or urgently finance the project.
- Do not state a funding target, valuation, round status, runway or traction metric unless the founder has approved and substantiated it.
- Do not promise referral volume, audience size or user conversions.
- Do not submit identity, tax, banking, wallet or account information without the founder's review.
- Keep copies of submitted forms, terms and responses in the provider evidence folder.
