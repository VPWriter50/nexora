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

## Implementation status — 3 December 2026

A conservative parser exists at `supabase/functions/ingest-public-intelligence/funding-programmes.mjs` for six fixed official programme landing pages: Ethereum ESP, Solana Foundation Grants, Arbitrum Foundation Grants, Uniswap Foundation Build, Uniswap Foundation Grants and Stellar Community Fund.

A proposed schema migration now separates standing programme identities (`funding_programmes`) from individual application windows (`funding_opportunity_rounds`) and records immutable review events in `funding_opportunity_review_events`. The model keeps candidates unpublished by default. Programme publication requires verified source evidence plus approved terms and display rights. Round publication requires a verified, reviewed round with a confirmed application URL and an explicit status. Reviewer-only users can inspect the queue but cannot publish or edit it; admin/analyst roles manage the records. Public roles can read only published programmes and rounds.



The staff ingestion desk now exposes a staff-only **Create private programme draft** action for the six exact allowlisted funding candidates. It revalidates the candidate record type, source slug and exact official URL, checks for an existing programme identity before insertion, and writes only the minimum programme identity fields. Verification status, terms approval, display-rights approval, source-check timestamp, round status, application URL, deadline, amount, eligibility and publication status are deliberately not set by this action; database defaults keep the draft unverified and unpublished. Duplicate identities are not overwritten. The action is available only to admin/analyst roles; reviewers remain read-only. The funding programme schema must be applied through the approved migration process before this UI action can work in an environment.
The same staff desk now includes a funding review workspace. Analysts/admins can create unverified round drafts, then record a verified round only after supplying an official application URL, explicit source-confirmed lifecycle status and evidence excerpt. The programme review workflow records source verification separately from terms approval and display/redistribution-rights approval; each approval requires its own official-domain evidence URL and at least 20 characters of reviewer notes. Publishing is a separate action and the database constraint independently enforces the source-check, evidence, rights and reviewer gates. Round verification does not publish a round. The UI is deliberately read-only for reviewer-only accounts.

The disposable PostgreSQL rehearsal includes the funding migration twice to test idempotency, publication-gate rejection, staff review, audit logging, reviewer write denial and anonymous visibility. All checks passed in GitHub Actions run #898 (commit `2255c6b66c757a002289afb5f4b01c0998a797cc`). This is a disposable fixture, not a production backup restore.

The parser is now wired to the existing private `ingestion_records` candidate inbox through a metadata-only text-fetch task. The provider is registered inactive, and the task is excluded unless both `ENABLE_OFFICIAL_FUNDING_DISCOVERY=true` and `FUNDING_SOURCE_TERMS_REVIEWED=true` are explicitly configured **and** the provider is explicitly activated in the database by staff after the source review. The task does not set the provider's `is_active` flag, does not write to `funding_programmes` or `funding_opportunity_rounds`, and does not publish anything. The two environment flags are an operational guard, not proof that a legal review has occurred; set them only after source-specific terms, robots guidance, caching/display rights and stable public interfaces have actually been reviewed. The integration, parser safeguards, smoke assertions and Edge Function type-check passed in GitHub Actions run [#905](https://github.com/VPWriter50/nexora/actions/runs/47019615289), including the disposable PostgreSQL migration rehearsal and idempotency assertions. This run used a disposable fixture, not a production backup restore. No source has been activated or fetched by this code change. A reviewer must verify every round's current application route, status and deadline.

## Next implementation gate

Do not add a broad scraper or automatically mark these sources active. First inspect each source's robots/terms and stable public interface, identify whether it has RSS/API/structured data, and build parser fixtures from representative official responses. Prefer a small number of well-tested official sources over a large noisy feed. Keep the current GitHub discovery integration candidate-only; GitHub search results are not evidence that a grant, accelerator, airdrop, testnet or token launch is real.
