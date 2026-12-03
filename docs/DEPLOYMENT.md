# Cloudflare Pages preview deployment

The application is a static, dependency-light set of pages in `web/`. It loads the pinned Supabase JS client from esm.sh. Public dashboard data uses the publishable key; authenticated research, project/funding and personal workspace pages use Supabase Auth plus RLS.

## Preview without changing the current production site

1. Keep the current Pages production project settings unchanged.
2. If the existing Pages project is connected to GitHub and preview deployments are enabled, select branch `build/nexora-production-foundation` in Cloudflare Pages and open its generated preview URL.
3. If branch previews are not enabled, create a separate Pages project connected to this repository and set its production branch to `build/nexora-production-foundation`; set the root directory to `web` and leave the build command empty. This is a separate preview project, not the existing production project.
4. Check the page on desktop and mobile. Confirm the status shows a live Supabase connection and that token, ecosystem and project tables load.
5. Verify the preview's network requests use only the public publishable key. Never add a service-role key to Pages environment variables or browser code.

## Promotion

Do not change the current Pages production branch or merge this branch into `main` until the preview, security SQL and workflows have been reviewed and approved. The branch contains authenticated research editing, project/funding records and private watchlist/alert-rule storage. These depend on the proposed SQL being reviewed and applied. Alert-rule evaluation and notification delivery are not implemented yet.

## Supabase Auth redirect configuration

Before testing the email magic-link sign-in:
1. In Supabase Dashboard, open Authentication → URL Configuration.
2. Add the exact Cloudflare Pages preview origin plus `/research.html`, `/portfolio.html`, `/watchlists.html`, `/ingestion.html`, `/provider-review.html` and `/contracts.html` to the allowed redirect URLs. If the preview hostname changes per deployment, use a narrowly scoped supported wildcard for the preview hostname, or use a stable separate preview project/domain.
3. Set the site URL to the stable public app origin when one exists.
4. Confirm the magic link returns to the page and the app can call `nexora_my_roles()`.

Do not allow broad arbitrary redirect patterns. The application must not be used for staff writes until both proposed SQL scripts have been reviewed and applied and the founder's admin role is assigned.


## Ingestion function authorization

The source for both existing scheduled Edge Functions is now versioned under `supabase/functions/`. The branch adds an application-level JWT claim check requiring `role=service_role`; Supabase gateway JWT verification must remain enabled. The current scheduled jobs use a Vault token whose JWT role was checked without exposing the token value and is `service_role`. The guarded function source is not deployed by this repository change. Deploying it is a separate production action; keep the existing schedules and Vault secrets unchanged until a controlled deployment is approved.


## Multi-source intelligence ingestion (not deployed)

The feature branch adds `supabase/functions/ingest-public-intelligence/index.ts`. It collects candidate records from:
- DefiLlama public protocol and chain catalogues, stablecoin records, DEX volume, fees and open-interest overview data.
- Alternative.me daily Crypto Fear & Greed index, materialized to `market_sentiment_snapshots`; the public dashboard reads the cached snapshot and displays adjacent attribution: “Data from alternative.me”.
- Ethereum Chain Registry EVM network metadata, including chain IDs, native currencies, explorer references and unverified RPC URLs.
- GitHub repository search for DeFi, blockchain and zero-knowledge projects.
- Optional DEX Screener token profiles, community takeovers and boosts.
- Optional GeckoTerminal new-pool discovery, rotating one network per run to stay within its low public request budget.
- Optional Mempool.space Bitcoin fee, mempool and chain-tip snapshots.
- Optional Binance Spot and Kraken exchange ticker snapshots for cross-provider market checks.

The function requires a verified service-role JWT claim and uses the server-side Supabase service-role key. Do not call it from browser code. It writes run-scoped records to `ingestion_records` as `pending`; it does not create or publish projects, tokens, claims or opportunities automatically.

Before enabling:
1. Review and rehearse `supabase/proposed/intelligence-ingestion.sql` after the other SQL proposals. Its ingestion key is run-scoped so duplicate records within a run are collapsed while later runs preserve new observations. It also creates the RLS-protected public `market_sentiment_snapshots` table with a read-only policy.
2. Review each provider's terms, attribution, storage and redistribution rights. See `docs/DATA-SOURCE-CATALOGUE.md`.
3. Deploy the new function only after explicit approval, keeping gateway JWT verification enabled.
4. Keep `ENABLE_DEXSCREENER_DISCOVERY`, `ENABLE_GECKOTERMINAL_DISCOVERY` and `ENABLE_MEMPOOL_DISCOVERY`, `ENABLE_BINANCE_MARKET_DISCOVERY` and `ENABLE_KRAKEN_MARKET_DISCOVERY` unset/false until their terms have been reviewed and approved. A `GITHUB_TOKEN` is optional and must be stored as an Edge Function secret; unauthenticated search has stricter limits.
5. Configure a schedule only after controlled deployment and a successful manual test. Do not change existing CoinGecko/DefiLlama cron jobs as part of this branch work.

The staff review desk at `web/ingestion.html` requires the updated `research-access.sql` to grant role-scoped access to `ingestion_runs` and `ingestion_records`. Analysts can accept/reject/mark duplicates and add notes; reviewers can read but do not have candidate update rights.

The collector is a candidate-ingestion foundation, not a complete A-to-Z data service. Fundraising, official airdrop/testnet sources, audits/security, token unlocks, news and broader chain RPC integrations require separate source adapters and review workflows.


## Proposed SQL migration order and rehearsal

The branch now has a disposable PostgreSQL 17 migration rehearsal in CI. It builds a minimal Supabase-compatible fixture and executes the proposed migrations in this order:

1. `supabase/proposed/security-hardening.sql`
2. `supabase/proposed/research-access.sql`
3. `supabase/proposed/user-workspace.sql`
4. `supabase/proposed/intelligence-ingestion.sql`
5. `supabase/proposed/alert-notifications.sql`
6. `supabase/proposed/provider-intelligence.sql`
7. `supabase/proposed/funding-opportunities.sql`
8. `supabase/proposed/performance-indexes.sql`

The rehearsal runs the complete migration chain twice to check idempotency, then tests RLS enablement, removal of anonymous write grants, preservation of service-role ingestion access and the RLS event trigger, publication filtering, user-owned watchlist/alert isolation, notification ownership, provider evidence timestamps, country-scoped verification and reviewer read-only permissions.

This is a behavioral test against a purpose-built fixture, not a substitute for rehearsing against a fresh owner-run manual logical export of the current live database. The 27 November archive is historical and is not accepted as a fresh backup. The fixture cannot prove that every existing production constraint, extension, grant, event trigger, default privilege, data value or deployed function behaves identically. Export and restore a fresh production schema/data backup, rehearse the exact scripts there, compare pre/post grants and row visibility, and obtain explicit approval before applying anything to production.


## CI coverage for the branch preview

The GitHub Actions workflow can be run on pushes to `build/**`, pull requests targeting `main`, or manually with `workflow_dispatch`. The Node smoke suite syntax-checks the standalone crypto-tools browser module in addition to the staff review page and verifies the market-snapshot freshness safeguards. Deno type-checking covers the two scheduled sync functions, public intelligence collector, alert evaluator and the Sourcify contract-lookup Edge Function. The PostgreSQL 17 job replays all eight proposed migrations twice against a disposable fixture and runs RLS/publication/user-isolation assertions. A passing fixture run does not establish compatibility with production data; production restore rehearsal remains a release gate.


## Foreign-key index remediation

A live Supabase performance-advisor scan on 2 December 2026 reported eight unindexed foreign keys. The branch adds `supabase/proposed/performance-indexes.sql` after provider intelligence. It adds eight single-column indexes without dropping existing indexes. The PostgreSQL 17 fixture now models those foreign keys and the SQL assertions require all eight indexes after both migration passes. The nine advisor-reported unused indexes are intentionally retained: low-traffic or newly introduced tables can make usage counters misleading, so no index is dropped based on a single scan.
