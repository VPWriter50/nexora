# NEXORA launch readiness

**Snapshot date:** 4 December 2026  
**Status:** Pre-release preview; not yet ready for a commercial production launch.

This document records verified current state and separates working backend services from remaining product, legal, provider and deployment gates.

## Verified backend state

- 59/59 public tables have RLS enabled.
- Anonymous column-scoped reads are limited to four public data tables.
- Five curated research views are readable by authenticated users only.
- Three private workspace tables use owner-scoped policies.
- No client-role privileges exist on the 42 RLS-enabled tables without policies.
- The public security-definer helper has no execution grant to PUBLIC, anon or authenticated.
- 22 scheduled jobs were active in the latest inventory; zero failed cron executions were recorded in the last 24 hours.
- 27/27 official feeds returned HTTP 200; 283 feed/item rows are stored and remain internal-review-only.
- The research task queue contains 2,134 tasks: 2,102 awaiting review and 32 queued, with no failed/dead-letter tasks.
- The evidence set contains 471 rows: 21 marked verified and 450 unverified. All 343 projects have at least one linked evidence row.
- Current data inventory: 343 projects, 427 ecosystems, 255 tokens, 392 research sources, 4 funding rounds, 0 campaigns and 0 research reports.

## Current application boundaries

### Connected

- Ecosystem and token registry data reads.
- Public Markets & DeFi datasets: DefiLlama, Alternative.me and Frankfurter.
- Authenticated research catalogue and five read-only views.
- Email OTP/magic-link UI, session restoration, profile display-name editing, owner-scoped cloud watchlists and private research notes.
- Server-side scheduled ingestion and operational audit records.

### Still prototype, internal-only or incomplete

- Testnet, airdrop and token-sale pages do not yet provide a verified global opportunity catalogue.
- Research reports have no published records.
- Alerts do not send notifications.
- Editorial review and admin controls are not fully database-backed; local review actions are not a production workflow.
- Official feed items and several network/provider snapshots remain internal-only.
- Governance historical recovery is still running; pagination-limited and split windows must not be described as fully recovered.

## Release-blocking work

1. **Figma and final frontend:** founder is completing the Figma design. After it is provided, map screens to real data and either implement or clearly label/hide prototype-only modules.
2. **Authentication E2E:** configure Site URL and redirect allow-lists for preview/production origins; verify email delivery and expiry; test session restore and sign-out; test two independent accounts for isolation. One Auth user exists, but no verified end-to-end test result is recorded here.
3. **Auth hardening:** enable Supabase leaked-password protection before public account onboarding.
4. **Provider permissions:** CoinGecko Demo is not approved for public commercial display/redistribution. CoinMarketCap account-specific use and display terms need revalidation. Keep Blockscout, Mempool.space, shared RPC, official feeds and other marked internal-only data out of public views until rights are cleared.
5. **Legal/trust:** publish reviewed Privacy Policy and Terms of Use, provider attribution, risk/non-advice disclosures and a contact route. NEXORA is a provisional brand and is not trademark-cleared.
6. **Cloudflare verification:** confirm the Pages project is connected to the intended repository/branch, root output settings, latest deployment status, preview and production URLs, TLS and security headers. This session has no Cloudflare account-management connection and could not independently inspect the Pages dashboard or perform a live browser smoke test.
7. **Browser QA:** test public vs authenticated access, desktop/mobile layouts, empty/error states, auth and cross-account isolation, source links, keyboard/accessibility and console/network errors.
8. **Operational readiness:** retain verified backup/restore evidence, complete off-device archive storage, document restore/recovery steps, and keep scheduled ingestion/queue monitoring in place.

## Provider-use gate

- DefiLlama, Alternative.me and Frankfurter are the current public-facing market/DeFi integrations, subject to their attribution, source and usage conditions.
- CoinGecko Demo data is collected server-side but is not commercially cleared for public display. The Token Intelligence page's use of CoinGecko snapshots must be gated or covered by an appropriate licence before commercial launch.
- CoinMarketCap is used for backend comparison/ingestion; do not expose its snapshots publicly until current account-specific rights are verified.
- DEX Screener is disabled.
- Internal official-feed items are not republished; all 27 feeds remain `internal_review_only`.

## Launch decision

**Do not label the current build as a fully live production product yet.** It can be described accurately as a working pre-release preview with live backend ingestion and selected connected data surfaces. Commercial production launch should wait until the design, auth, provider-rights, legal, Cloudflare and browser-QA gates above are closed.


## 2026-12-05 clarification — current frontend and source-rights posture

This section supersedes any older wording above that conflicts with the later frontend rights patches and the 5 December integration audit.

- Public browser reads are limited to ecosystem/token metadata plus the two reference feeds described below; public token market snapshots and ecosystem TVL snapshots remain withheld.
- Direct DefiLlama requests and DefiLlama-backed public snapshot reads were removed from the frontend. Keep those values withheld pending written permission.
- CoinGecko Demo market snapshots remain excluded from public browser queries; CoinMarketCap data remains internal until account-specific rights are confirmed.
- Alternative.me Fear & Greed may be shown only with prominent attribution immediately beside the value. The provider's API page says commercial use is allowed subject to that attribution.
- Frankfurter is a reference-rate aggregator; it does not own underlying central-bank/institutional rates. Check the originating provider's terms for each pair and label values as reference rates.
- Current product screens remain a mixture of working foundations, partial implementations and prototypes. The A–Z delivery matrix is the canonical screen-by-screen map; no full A–Z launch is claimed.
- Backend scheduled jobs and provider ingestion may exist in the connected Supabase project. This GitHub-only work does not inspect, pause, alter or activate any of those jobs.
