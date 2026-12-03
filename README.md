# NEXORA — Crypto Intelligence Platform (early access build 0.2)

A free-first, research-led crypto intelligence web application. The `index.html` frontend includes project discovery, candidate profiles, local watchlists, research desk, methodology, funding structure, lifecycle tracking, markets/DeFi, testnet, airdrop, token sale, token intelligence, research/report, alerts and admin/source pages. The Ecosystem Intelligence page and Token Intelligence page read approved public fields from the live Supabase database. Project discovery, editorial actions, watchlists and several opportunity modules remain prototype/local-only until their secure data and authentication workflows are implemented.

## Live integrations included
- DefiLlama public endpoint: `https://api.llama.fi/protocols` (protocol catalogue and TVL).
- DEX Screener public endpoint: `https://api.dexscreener.com/latest/dex/search` (pair search, price, liquidity and volume).

These are browser-side public integrations for the initial static preview. API availability, CORS, rate limits and provider terms may change. Market data is not independently verified research. Other sections are structured product modules, not falsely represented as live populated data.

## Database
The live Supabase project is `vbsfwjrezueougnjbtfe` (PostgreSQL 17). Its current production schema is the 23-table application model; `schema.sql` is an earlier starter schema and is not the canonical production schema. The frontend uses the public publishable key and a narrowly scoped anonymous column allowlist for four read endpoints. RLS is enabled on all 23 public tables; four anonymous SELECT policies remain in place. Do not grant broad browser access to the other tables. Never put a Supabase service-role key or provider secret in frontend JavaScript.

## Preview locally
Open `index.html` in a modern browser, or run a local static server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish a free preview
1. Create a GitHub account and a new repository named `nexora`.
2. Upload `index.html` (and keep `schema.sql`, `README.md` in the repository).
3. In Cloudflare, open Workers & Pages → Create → Pages → Connect to Git.
4. Select the repository. Framework preset: None. Build command: leave empty. Build output directory: `/` (or `.` if prompted).
5. Deploy. Cloudflare will provide a `*.pages.dev` address. No custom domain is required for this first preview.

## Database connection
The deployed frontend is already connected to the existing NEXORA Supabase project using its public publishable key. Do not rerun the legacy `schema.sql` against production: it does not match the current 23-table production schema. Browser requests are limited to the approved read columns. Privileged ingestion uses server-side Supabase Edge Functions with JWT verification and service-role authorization; service-role credentials must never be placed in frontend code.

## API integration status
| Source | Role | Current implementation |
|---|---|---|
| DefiLlama | TVL, protocols and chains | Public browser endpoints for live protocol/TVL discovery; server-side `sync-defillama-chains` Edge Function is deployed |
| DEX Screener | DEX pairs, liquidity and volume | Public browser-side pair search; obey provider rate limits |
| CoinGecko | Prices, market cap and token metadata | Server-side `sync-coingecko-markets` Edge Function is deployed; requires its server-side API key |
| GitHub | Repositories, releases and developer activity | Not yet connected to the live ingestion workflow |
| RootData | Project discovery, funding and investors | Not yet connected; credentials must remain server-side |
| Etherscan | Contract and chain explorer data | Not yet connected; API access and supported chains depend on provider plan |
| Official project sources | Testnets, airdrops, token sales and milestones | Requires curated source registry and reviewed ingestion; no universal reliable free API exists |

## What is not yet production-ready
- Supabase connection, authentication, admin roles and database-backed forms.
- Scheduled ingestion, persistent historical snapshots, retries and alert delivery.
- RootData/CoinGecko/GitHub/Etherscan credentialed connectors.
- A verified global testnet/airdrop/IDO/ICO dataset. Candidate records must be collected and checked; the prototype intentionally does not fabricate active opportunities.
- Security review, privacy policy, terms, monitoring, backups and domain/trademark clearance.

## Important
NEXORA is a provisional working brand, not trademark-cleared. The project records in the starter UI are research candidates, not investment recommendations. This product is not financial advice.
