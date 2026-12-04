# Frontend–Backend Integration Readiness Audit

**Audit date:** 4 December 2026  
**Repository:** `VPWriter50/nexora`  
**Branch:** `main`  
**Frontend:** static `index.html` (no package/build step)  
**Backend:** Supabase project `vbsfwjrezueougnjbtfe`  
**Status:** implementation review only; no application, database, or deployment changes made.

## Executive summary

NEXORA already has a meaningful working foundation. The current static frontend connects to four narrowly exposed public datasets, a curated authenticated research catalogue, and owner-scoped private workspace tables. The next development phase should be a controlled hardening and integration pass—not a rewrite or another parallel schema.

The design work remains in progress. This audit therefore records implementation facts and release blockers without changing UI code ahead of the final Figma design.

## 1. Existing frontend integration

### Public data

The current `index.html` directly calls the Supabase REST API using the publishable key and reads:

- `ecosystems`
- `ecosystem_metrics_snapshots`
- `tokens`
- `token_market_snapshots`

The ecosystem and token renderers already implement search/filter controls, latest-observation selection, empty states, and partial-load handling. Market/protocol context also fetches public DefiLlama, Alternative.me and Frankfurter endpoints independently and reports partial failures.

### Authenticated research

The browser uses Supabase Auth email OTP/magic links and reads five curated views:

- `v_research_project_catalog`
- `v_research_project_evidence`
- `v_research_project_founders`
- `v_research_project_funding`
- `v_research_project_metrics`

The catalogue currently loads all five views together, then renders project cards and a project dossier with linked evidence, funding, founder and metric sections. It distinguishes evidence verification status and source provenance.

### Private workspace

The frontend uses:

- `user_profiles` for display-name/profile data
- `user_watchlist_items` for authenticated cloud watchlists
- `research_notes` for private note CRUD

The current implementation avoids merging an anonymous browser watchlist cache into an authenticated account. Keep that isolation behaviour.

## 2. Verified backend boundary

The latest backend audit recorded:

- 59 public tables; RLS enabled on all 59.
- Anonymous column-scoped reads on four public data tables only.
- Authenticated research reads through the five curated views above.
- Owner-scoped policies for the three private workspace tables.
- Operational, ingestion and internal research tables remain unavailable to browser roles.
- Public execution of the public security-definer helper is revoked from client roles.

**Implementation rule:** do not add direct browser reads to operational tables or internal research tables to make a screen appear populated. Continue to use the curated views or an appropriately authenticated server-side workflow.

## 3. Confirmed coverage and honest UI states

Latest audited snapshot:

| Dataset | Current count | Product treatment |
|---|---:|---|
| Projects | 343 | Curated authenticated catalogue |
| Ecosystems | 427 | Public registry; show observation coverage |
| Tokens | 255 | Public token metadata; market data needs provider-rights gate |
| Research sources | 392 | Internal provenance records |
| Evidence | 471 | 21 verified; 450 unverified |
| Funding rounds | 4 | Sparse sourced coverage; never imply comprehensive coverage |
| Campaigns | 0 | Empty state; no invented opportunities |
| Research reports | 0 | Planned/publishing workflow, not a populated report library |
| Official feed items | 283 | Internal review only; not a public news feed |

Automated discovery, source retrieval and feed health are not equivalent to verification, editorial approval, or publication rights.

## 4. Release blocker: CoinGecko Demo data in the public token UI

A targeted database check identified the provider attached to the current token-market query:

- Provider: CoinGecko
- Access type: `free_demo_api_key_noncommercial`
- Provider record explicitly says Demo/free access is for exploration/testing, not commercial product use; commercial launch requires an appropriate plan, and redistribution/resale requires separate rights.
- The current public frontend query hardcodes this provider ID and fetches token price, market cap, volume and supply snapshots from `token_market_snapshots`.
- The matching provider currently has 1,850 snapshots covering 254 tokens; latest observation in the check was 4 December 2026 00:15 UTC.

**Required before public/commercial release:** remove this provider's data from public browser display until the applicable rights are confirmed, or replace it with a provider/source whose terms permit the intended display. Do not assume that an API key or public database grant creates display or redistribution rights. Do not silently relabel these values as another provider's data.

This audit did not change grants, RLS, rows, provider status, or the frontend. The current preview should be treated as a pre-release environment until this gate is resolved.

## 5. Other product and operational gates

1. **Authentication:** test magic-link delivery, redirect allow-lists, session restoration and sign-out on the actual preview and production domains. Test at least two independent accounts for watchlist and note isolation.
2. **Auth hardening:** leaked-password protection was disabled in the latest audit; enable it before public account onboarding.
3. **Editorial review:** official feeds remain internal-review-only. The current local review interactions are not a database-backed editorial approval system.
4. **Reports and alerts:** these are specifications/prototypes, not completed publishing or notification services.
5. **Governance:** retain internal-only boundaries and document incomplete historical pagination; do not expose restricted governance views.
6. **Legal and attribution:** review provider terms, Privacy Policy, Terms, risk/non-advice disclosure, credits and contact route before public launch.
7. **Deployment:** verify Cloudflare Pages project configuration, actual deployed commit, headers, redirects and preview/production URL configuration with the owner before release.

## 6. Recommended implementation sequence

### Phase A — after final Figma sign-off

1. Freeze the screen inventory and map every component to an existing view/table or a clearly labelled planned/empty state.
2. Create a small frontend data-access layer in the existing static application; centralise Supabase URL/key configuration, request handling, timeout/error states and query definitions without introducing a build system.
3. Remove the hardcoded CoinGecko Demo market-snapshot request from public rendering until rights are cleared.
4. Add explicit dataset freshness, provider attribution and “reported observation” labels to market and ecosystem metrics.
5. Align the research catalogue and project dossier to the final Figma field hierarchy; retain per-claim verification and source links.
6. Keep Campaigns, Reports, public News and public Tools empty or internal until their data and review workflows are genuinely ready.

### Phase B — verification

1. Browser-test anonymous access and each authenticated workflow separately.
2. Verify account isolation for notes and watchlists with two accounts.
3. Test partial provider failure, empty datasets, stale snapshots and malformed external URLs.
4. Check responsive layouts, keyboard navigation, focus states, contrast and safe external-link handling.
5. Re-run Supabase security/health checks after any backend change.
6. Verify the deployed Cloudflare commit and production configuration before describing the product as publicly launched.

## 7. Scope of this audit

Read-only inspection of the GitHub repository and targeted read-only Supabase queries. No files were changed by this audit, no SQL migrations or grants were applied, no ingestion was triggered, no paid service was enabled, and no deployment was made.


## 8. Follow-up implementation patch — 4 December 2026

**Commit:** `54365b708e0f6ff76ae2ee808bbe86715a7bdb57`

The public frontend was updated after the initial audit:

- Removed the CoinGecko Demo `token_market_snapshots` request and its hardcoded provider filter from the browser.
- Token registry metadata remains readable; public market price, market-cap, 24-hour volume and change values now display as withheld rather than implying licensed live market data.
- The token page now explains why market fields are withheld and links to the provider credits/terms page.
- The public Supabase fetch helper now has a 15-second abort timeout, explicit JSON accept header, no-store cache mode, bounded error text, and JSON-array response validation.
- The public registry loader now makes three calls rather than four: ecosystems, ecosystem TVL snapshots, and token metadata.

**Verification:** the committed file was fetched again from the default branch and statically checked for removal of the CoinGecko provider ID/query, presence of the empty market-snapshot state, withheld market totals, timeout handling and response-shape validation. This was a source-level verification, not a browser runtime test.

**Remaining:** confirm provider display rights before re-enabling market prices; test the deployed preview in a browser; review the other direct public-provider calls separately before commercial release. No Supabase database changes or Cloudflare deployment were made by this patch.


A second small hardening commit, `29fd117ae73477fcb0ea140af309a46b116508c2`, also adds 15-second abort timeouts and no-store fetch behaviour to the six external public-data requests used by the Markets & DeFi dashboard. This prevents a stalled upstream provider from leaving the refresh pending indefinitely. The source-level verification was repeated against the latest committed `index.html`.


## 9. Public provider-rights safeguards — 4 December 2026

The follow-up provider review resulted in a public frontend-only safeguard patch.

- DefiLlama direct browser requests for protocol metrics, chain TVL, stablecoin supply and DEX volume have been removed pending written permission.
- Public ecosystem TVL snapshots are no longer queried from `ecosystem_metrics_snapshots`; the ecosystem registry and token metadata remain available.
- Fear & Greed retains its Alternative.me data feed and now has an adjacent linked attribution in its metric card.
- USD/INR retains its Frankfurter reference-rate feed and now has an adjacent linked source/licence reference.
- CoinGecko Demo market snapshots remain excluded from public browser queries.
- No Supabase schema, data, grants, RLS policies, ingestion jobs or Cloudflare deployment were changed.

Frontend commits: `4eb33d8b5598f24002ee2ac4d7c170d2d1f36b70` and `7276693294497fa0717916654ffefff032f503eb`.

Source-level verification confirms no direct DefiLlama API host or public ecosystem TVL snapshot query remains in `index.html`, while the ecosystem and token registry queries remain. This is not a browser runtime test; deploy-preview validation remains pending.


A final Sources & Credits clarification was included in frontend commit `a250caf24aa3859fe498c3825f6b8c6f38a13469`: the DefiLlama entry now describes it as a documentation/methodology reference and explicitly states that NEXORA's public display is disabled pending written permission. The terms link points directly to DefiLlama's Terms of Use.



## 10. Follow-up frontend inspection — 4 December 2026

A source-level inspection against the browser QA checklist identified one additional provider-rights exposure in the authenticated research catalogue: the browser was querying `v_research_project_metrics` and rendering `total_value_locked` values in project cards and dossiers. Authentication does not itself grant republication rights, so this was not an acceptable workaround for the public TVL display restriction.

**Corrective commit:** `3479e147c5324a6bf93984b954f672ce408a465e`

- Removed the authenticated browser query to `v_research_project_metrics`.
- Removed the corresponding client-side TVL metric rendering from research cards and project dossiers.
- Replaced it with an explicit notice that TVL and provider-dependent on-chain metrics remain withheld pending confirmation of public display and redistribution rights.
- Added guarded local-storage array parsing for anonymous watchlist and local research-candidate state, so malformed or unexpected stored JSON no longer prevents the application from starting.
- Kept the five curated research views' remaining project, evidence, funding and founder reads unchanged.
- No Supabase view, table, data, grants, RLS, Auth configuration, ingestion, or Cloudflare deployment was changed.

**Source-level verification:** fetched the committed `index.html` again and confirmed that the metrics view request and `catalog.metrics` rendering are absent; research cards and dossiers show the withheld state; guarded local-storage parsing is present; the previously removed public CoinGecko, ecosystem TVL and DefiLlama requests remain absent.

**Limitations:** this is static source verification only. It does not establish browser runtime correctness, provider permission, database access behaviour, or deployed-preview parity. The browser QA checklist remains unexecuted.

## 11. Follow-up frontend safety review — 4 December 2026

A source-level review of the Discover workspace found that local project-candidate fields were interpolated into HTML without escaping, while project names were inserted into inline JavaScript event-handler attributes. A locally stored draft containing markup or quote characters could therefore alter rendered markup or interfere with the interaction code.

**Corrective frontend commit:** `61716ad0281bbd701d860f82c5138e2bb553ec13`

- Escaped project name, mark, ticker, ecosystem, description, sector and lifecycle text before rendering project cards and the local project dossier.
- Replaced project-card inline JavaScript handlers with data attributes and event listeners bound after rendering.
- Replaced inline modal click handlers in the local dossier and add-draft dialog with event listeners.
- Normalized locally stored custom project records to bounded string fields and ignored malformed records without a usable name.
- Added maximum lengths to draft inputs and handled local-storage write failures without leaving a misleading success state.
- Escaped toast text before inserting it into the page.
- Kept the existing watchlist key semantics and local-only draft behaviour; no database or provider access was added.

**Static source checks:** all 11 targeted assertions passed against the newly fetched committed file, including escaped card/dossier text, absence of inline project watch/profile handlers, delegated actions, normalized drafts, bounded input fields, handled storage failure, escaped toast text, and retention of the previous provider-rights exclusions.

**Limitations:** these checks inspect source only. They do not prove runtime safety, complete DOM-XSS absence, browser compatibility, or deployed-preview parity. The manual browser QA checklist remains pending and should include adversarial draft values such as quotes, apostrophes, ampersands, angle brackets, and long Unicode strings.

No Supabase schema, data, grants, RLS, Auth configuration, ingestion, Cloudflare deployment, Figma, paid service, or provider activation was changed.

## 12. Follow-up session-transition hardening — 4 December 2026

A further source review identified an asynchronous account-switch race: a private notes, catalogue, or watchlist request started for one signed-in user could complete after the session changed. Without a current-session check, an old response could overwrite the newly active account's visible state.

**Corrective frontend commit:** `0eaddc43db4993756cd1788cd5a164b94e226af3`

- Added request-generation counters for private notes and the authenticated research catalogue.
- Invalidated pending private-data responses and cleared cached catalogue state when the active user changes.
- Required both the request generation and current user ID to match before rendering notes or catalogue results/errors.
- Ensured an older notes request cannot reset the loading flag belonging to a newer request.
- Captured the requesting user ID for cloud watchlist sync and discarded responses after a session change.
- Handled local watchlist-cache write failures without treating a successful cloud read as a failed sync.

**Static verification:** 11 targeted source assertions passed, covering request invalidation, response/user checks, loading-state cleanup, watchlist response guards, preservation of draft-rendering protections, and continued exclusion of restricted market/TVL browser queries.

**Limitations:** this is source-level verification, not a two-account runtime test. The browser QA must still exercise a delayed request followed by sign-out/account switch, including notes, catalogue and watchlist flows, and verify that no prior-account content appears after the transition.

No Supabase schema, rows, grants, RLS, Auth configuration, ingestion, Cloudflare deployment, Figma, paid services, or provider activation was changed.

A small follow-up in frontend commit `ed70fe46b34ddb1be10a84dc0969cfa7f8bd886d` also makes local watchlist-cache write failures non-fatal and communicates when a change is only retained for the current browser session. Cloud-synced project references are restricted to string values before entering the in-memory watchlist. This does not alter the database contract or guarantee persistence when browser storage is unavailable.
