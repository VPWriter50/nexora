# Primary-source funding and builder-programme catalogue

**Research snapshot:** 3 December 2026  
**Purpose:** seed a source-first review queue for grants, RFPs, research support, hackathons and ecosystem funding. This is a source directory, not a live opportunity feed and not legal or eligibility advice.

## Publication and ingestion rules

1. A programme's official page is the authority for its eligibility, geography, deadline, award, application status and terms. Never infer these from a search result, repository, aggregator or old announcement.
2. Store a programme as `unverified` until a reviewer records the official page, checked-at timestamp, programme owner, application route, current status and evidence for every time-sensitive field.
3. Separate programme identity from an individual funding round. A standing programme can exist while no application window is open.
4. Preserve the official source URL and a short evidence excerpt. Do not scrape application forms, personal data, gated dashboards or undocumented endpoints.
5. Never label a programme "open" from a general programme landing page alone. Re-check the application page and deadline immediately before publication.
6. Keep third-party aggregators as discovery aids only; reconcile every listing against the programme owner's own site.
7. Commercial display, caching and redistribution rights must be reviewed separately from whether a page is publicly accessible.

## Official programme sources

| Ecosystem / owner | Official source | What it can establish | Review notes |
|---|---|---|---|
| Ethereum Foundation — Ecosystem Support Program | https://esp.ethereum.foundation/ | Mission, funding routes, office hours, wishlist/RFP and programme information | ESP describes support for open-source public goods, infrastructure, research, builder tools and community resources. Confirm the specific Wishlist/RFP before treating it as an open call. |
| Ethereum Foundation — funded projects | https://esp.ethereum.foundation/funded-projects | Historical award/project evidence | This is an award-history source, not an application opportunity. Use for programme taxonomy and precedent only. |
| Ethereum Foundation — applicant guidance | https://esp.ethereum.foundation/applicants | Application process and selection guidance | The page describes technical approach, ecosystem impact and open-source expectations; confirm current details before eligibility decisions. |
| Solana Foundation — Grants and Funding | https://solana.org/grants-funding | Foundation funding routes, RFPs, ecosystem funding and application guidance | Distinguishes Foundation funding from ecosystem-run programmes. Public-good and open-source criteria matter; commercial projects may need a convertible grant route. |
| Arbitrum Foundation — Grants | https://arbitrum.foundation/grants | Programme-level information and current programme cards | Recheck each programme card's own details and apply link; programme status can change. |
| Uniswap Foundation — Build | https://www.uniswapfoundation.org/build | Funding and builder-support pathways across Uniswap and Unichain | Different tracks have distinct eligibility, TVL, product and ecosystem requirements; do not flatten into one generic grant. |
| Uniswap Foundation — Grants | https://www.uniswapfoundation.org/grants | Programme portfolio and previously supported work | Useful for research/tooling/governance taxonomy; project spotlights are not necessarily open calls. |
| Stellar Community Fund | https://communityfund.stellar.org/awards | Build award tracks, submission criteria and round information | Treat each round and deadline separately. Verify current submission status and official rules before publication. |
| Stellar community and funding overview | https://stellar.org/community | Official entry point for Stellar funding and builder programmes | Use to discover programme-specific official pages; do not infer an open award from the overview alone. |

## Discovery-only secondary sources

| Source | URL | Permitted use | Not permitted |
|---|---|---|---|
| ethereum.org community grants index | https://ethereum.org/community/grants/ | Discover additional Ethereum ecosystem programme owners | Do not treat its community-maintained list as the final authority for status or deadlines. |
| grants.watch | https://grants.watch/programs | Discover programme names, funders, categories and possible rounds | Do not publish status, deadline, award amount or eligibility without checking the funder's official source. |

## Candidate record contract

A future ingestion adapter should emit a candidate with at least:

- `programme_name`, `programme_owner`, `ecosystem`, `programme_type`
- `official_programme_url`, `official_application_url` (nullable until confirmed)
- `round_name` and `round_url` (separate from standing programme identity)
- `status`: `unverified` by default; only a reviewer may set `open`, `paused`, `closed` or `ended`
- `deadline_at` (nullable; never inferred from page crawl date)
- `funding_min`, `funding_max`, `funding_currency` (nullable; retain source wording when not numeric)
- `geographic_eligibility`, `applicant_types`, `focus_areas`, `requirements`
- `source_checked_at`, `source_published_at`, `evidence_excerpt`, `reviewer_id`
- `terms_review_status` and `redistribution_status`, kept separate from opportunity verification

## Parser implementation status — 3 December 2026

A conservative parser now exists at `supabase/functions/ingest-public-intelligence/funding-programmes.mjs` for six fixed official programme landing pages: Ethereum ESP, Solana Foundation Grants, Arbitrum Foundation Grants, Uniswap Foundation Build, Uniswap Foundation Grants and Stellar Community Fund.

The parser:
- accepts only the fixed source allowlist and requires a usable page title;
- validates an optional canonical URL against the allowlisted host and path;
- records the page's title and short meta description as source evidence;
- emits a programme candidate with `status=unverified`, `publication_status=unpublished`, and null application URL, round, and deadline;
- never promotes generic links into application URLs or infers a currently open round.

Regression fixtures cover valid metadata, unknown sources, missing titles, off-source canonical URLs, oversized pages, and the rule that deadlines/application URLs remain null. This parser is not yet wired to scheduled fetching or the database. Source terms, robots guidance, cache/display rights, and stable page behaviour remain unreviewed; no funding source was activated or scraped.

## Next implementation gate

Do not add a broad scraper or automatically mark these sources active. First inspect each source's robots/terms and stable public interface, identify whether it has RSS/API/structured data, and build parser fixtures from representative official responses. Prefer a small number of well-tested official sources over a large noisy feed. Keep the current GitHub discovery integration candidate-only; GitHub search results are not evidence that a grant, accelerator, airdrop, testnet or token launch is real.
