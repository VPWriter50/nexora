# NEXORA Core Screens — Desktop and Mobile Wireframes

Status: implementation-ready UX specification, pending visual review.
Companion documents: PRODUCT_UX_VISION.md, UX_RESPONSIVE_SYSTEM_AND_DATA_MAPPING.md, EXISTING_UI_PRODUCT_AUDIT_2026-12-05.md.
This document defines layout and behaviour, not live data availability.

## Shared application shell

### Desktop
- Top bar (64–72px): NEXORA brand; global search trigger; market/session context; notifications; account.
- Left navigation (240–256px): Home; Discover; Markets; Projects; Fundraising; Token Sales; Exchanges; Wallets; DeFi; Opportunities; Performance; Research; Events; Workspace. Collapse to 64–72px icon rail.
- Main canvas: max-width 1440px; 24px gutters; 16px grid gap.
- Optional contextual drawer on the right for evidence, source details, methodology and entity relationships.
- Breadcrumbs on nested pages; clear page title and concise description.

### Mobile
- Compact top bar with brand, search and account.
- Bottom navigation: Home, Discover, Markets, Workspace; More opens remaining destinations.
- Page content uses 16px gutters and single-column layout.
- Filter sheet opens from bottom; applied filters appear as removable chips.
- Detail-page tabs scroll horizontally; entity identity remains compact and sticky.
- Use stacked cards instead of compressed multi-column tables.

## Shared social profile and Premium actions

- Desktop navigation shells include a compact **Connect with NEXORA** group with three separate profile-link buttons: **X / Twitter**, **LinkedIn**, and **Telegram**.
- Place an **Explore Premium** CTA directly beneath the social buttons. Use the established violet accent, accessible contrast, visible hover/focus treatment in implementation, and a clear external/navigation affordance.
- Mobile uses the existing **More** destination to expose the same social buttons and Premium CTA in a dedicated More drawer/sheet. Do not crowd the persistent bottom navigation.
- All four actions are shared reusable components, not one-off screen artwork. Keep labels consistent across every page and viewport.
- **Destination configuration gate:** official X/Twitter, LinkedIn, and Telegram URLs and the Premium plans/upgrade URL are pending. The Figma controls are visual placeholders only; do not invent URLs or present them as working links until the owner supplies and approves the destinations.
- Before release, verify each destination, open-in-new-tab behaviour where appropriate, keyboard focus, accessible names, and mobile tap targets (minimum 44px in the implemented responsive UI). If Premium is not yet available, route to an honest waitlist/coming-soon page rather than a dead or misleading checkout.

## Screen 1 — Home / Intelligence Dashboard

### Desktop layout
1. Page header: “Market & ecosystem intelligence”; selected market context and date/freshness.
2. Global market strip: total market cap, 24h volume, BTC/ETH context, sentiment. Each metric includes source and as-of timestamp; hide metrics without licensed/current data.
3. Four KPI cards: projects monitored, funding events in selected period, upcoming verified events, evidence requiring review (only for authorized users).
4. Main 8-column panel: intelligence activity stream with filters for project, funding, token, governance, security and research.
5. Side 4-column panel: saved watchlist and user-defined focus.
6. Lower section: ecosystem momentum, funding activity timeline, upcoming unlocks/events, recently updated entities.
7. Each panel has its own loading, no-data, stale and error state.

### Mobile layout
- Market strip as compact horizontally scrollable metric cards.
- Two-column KPIs where readable; otherwise one column.
- Activity stream as cards with event type, entity, timestamp and source state.
- Watchlist and calendar sections follow activity.
- Never show fabricated sample activity as live intelligence.

## Screen 2 — Discover / Global Search

### Desktop layout
1. Prominent search input with entity-type suggestions and recent searches.
2. Type tabs: All, Projects, Tokens, People, Investors, Exchanges, Launchpads, Ecosystems, Wallets, Research.
3. Filter rail: sector, chain, stage, status, evidence status, updated date.
4. Results table/list with entity, category, ecosystem, stage/status, key metric (when licensed), evidence coverage, last updated.
5. Right context drawer shows a preview of the selected entity and its sources.

### Mobile layout
- Search at top; type tabs horizontally scroll.
- Filters in a bottom sheet.
- Results are entity cards with identity, category, status, evidence and freshness.
- Search empty state suggests valid query refinements, not invented matches.

## Screen 3 — Markets / Screener

### Desktop layout
1. Market overview header and market-wide metrics with provider/source timestamps.
2. Asset class tabs: Tokens, Spot pairs, Derivatives, Stablecoins, DeFi protocols (only populated where approved).
3. Filter bar: chain, category, market cap, volume, price change, liquidity, exchange.
4. Data table: asset, price, 24h change, market cap, volume, liquidity, chain, provider timestamp.
5. Comparison tray allows selecting entities for side-by-side comparison.
6. Methodology link explains provider coverage, calculation and known exclusions.

### Mobile layout
- Summary metrics in compact cards.
- Filter sheet with active chips.
- Asset rows show name/ticker, price, percentage change and one secondary metric.
- Comparison tray becomes a sticky bottom action when selections exist.
- Do not imply that provider-restricted metrics are available.

## Screen 4 — Project Profile

### Shared header
- Logo/monogram, canonical project name, ticker if relevant, category, ecosystem, stage and status.
- Website/docs/GitHub links only when valid and sourced.
- Evidence status and last source check.
- Actions: add to watchlist, save research note, compare, share canonical URL.

### Desktop body
- Main column: overview, key facts, milestone timeline, funding history, team, token, ecosystem/integrations, governance, security, research and updates.
- Side column: evidence coverage summary, key sources, latest update, linked entities.
- Tabs: Overview, Funding, Team, Token, Ecosystem, Milestones, Governance, Security, Research, Evidence.
- Every factual claim links to one or more evidence records; show conflicting claims rather than silently choosing one.

### Mobile
- Compact identity header with status and watchlist action.
- Tabs horizontally scroll.
- Sections become stacked cards; evidence drawer becomes full-screen source view.

## Screen 5 — Token Profile

### Header
- Token name, ticker, network/contract identifier, project relationship and verified contract status.
- Market metrics only when source terms permit display and data is fresh.

### Tabs
Overview; Markets; Exchanges; Tokenomics; Unlocks; Holders/On-chain; Project; Governance; Evidence.

### Main content
- Price and market history with selected period and source.
- Supply, circulating/total/max supply and emissions, each with methodology and source.
- Unlock schedule and vesting distribution only when backed by reliable data.
- Contract/network changes and migration history.
- Exchange listings and market pairs only with permitted data.

## Screen 6 — Fundraising & Investor Intelligence

### Desktop
- Header metrics: rounds in selected period, disclosed capital, active stages, evidence coverage.
- Filters: stage, sector, chain, round date, geography, investor, disclosed amount.
- Funding rounds table: project, round, date, disclosed amount, lead, participants, source/verification.
- Investor directory panel and recent investor activity.
- Round detail drawer: source documents, amount disclosure status, valuation/allocation if actually disclosed, investor list and confidence.

### Mobile
- Funding round cards; stage and date filters in sheet.
- Amount shown as undisclosed when not public; never estimate from weak sources.
- Investor details open as entity profiles.

## Screen 7 — Token Sales & Launchpads

### Desktop
- Separate tabs: Upcoming, Live, Completed, Cancelled, Launchpads.
- Filters: ICO/IDO/IEO/other, chain, platform, sale date, eligibility, token, verification status.
- Sale cards/table: project/token, launchpad, sale window, price, allocation, vesting, eligibility, evidence status.
- Sale detail: official terms, participation requirements, vesting schedule, token distribution, launchpad history and source documents.
- Clearly distinguish announced, scheduled, active, completed, cancelled and unconfirmed.

### Mobile
- Status tabs horizontally scroll.
- Sale cards prioritize status, sale window, platform and eligibility.
- Critical terms are expanded before any external action.
- Do not present a sale as open without a current primary source.

## Screen 8 — Exchange Intelligence

### Desktop
- Tabs: CEX, DEX, Listings, Delistings, Markets/Pairs.
- Exchange profile: type, supported networks, market coverage, official links and methodology.
- Listing history table: token, venue, pair, announcement/effective date, status and source.
- Liquidity/volume comparisons only when comparable, licensed and sufficiently fresh.
- Distinguish provider-reported volumes from independently verified venue data.

### Mobile
- Exchange cards with type and supported network coverage.
- Listing history as event cards.
- Venue comparison is a selected-entity comparison view, not a compressed table.

## Screen 9 — Wallet & On-chain Intelligence

### Search and profile
- Explicit network selector plus address input.
- Validate address format for selected chain before querying.
- Wallet header shows address, network, first/last observed and attribution status.
- Unknown address is labelled “Unattributed address”; never infer person/entity identity.
- Tabs: Overview, Holdings, Transactions, Interactions, Counterparties, Labels & Evidence.

### Safety and trust
- Show source/indexer coverage and block/time range.
- Label entity attribution with confidence, source and last review.
- Distinguish token balances from fiat valuations and historical snapshots.
- Never claim wallet ownership based only on a heuristic cluster.

## Screen 10 — DeFi Intelligence

- Overview: protocol categories and chain coverage.
- Directory filters: category, chain, TVL/metric availability, source freshness.
- Protocol profile: overview, contracts, chains, TVL history, pools/markets, fees/revenue, governance, security and sources.
- Yield/returns must disclose gross/net basis, incentives, compounding assumptions and risks.
- Provider-restricted data remains internal or withheld until permission is established.

## Screen 11 — Opportunities

- Tabs: Testnets, Airdrops, Quests, Grants, Hackathons, Ecosystem programs.
- Each opportunity has status, project/organizer, official source, eligibility, requirements, reward disclosure, dates and last verification.
- Status lifecycle: discovered, under review, verified, active, ended, cancelled, disputed.
- User actions: save, mark progress, add private note; do not claim automated reward tracking unless implemented.
- Flag phishing risk and unofficial links; canonical official URL should be prominent.

## Screen 12 — Performance & Unlocks

- Performance tabs: Sale ROI, Listing performance, Token performance, Unlock calendar.
- Every return view discloses entry price source/date, exit price source/date, vesting, unlock availability, fees, slippage/liquidity assumptions and eligibility.
- Separate theoretical, vesting-adjusted and executable estimates.
- Show nominal return and realized return as distinct concepts.
- Unlock calendar supports month/week views, chain/project filters and allocation context.
- Never imply historical ROI predicts future performance.

## Screen 13 — Research & Media

- Tabs: News, Research reports, Explainers, Interviews, Announcements, Security incidents.
- Editorial list separates internal review, draft, approved and published.
- Public-facing views only read explicitly published records.
- Article detail includes author, publication/update time, sources, correction history and related entities.
- Feed ingestion is not editorial approval; internal-only items remain private.

## Screen 14 — Events & Calendar

- Calendar views: month, week, list.
- Filters: ecosystem, event type, chain, online/in-person, organizer, verification.
- Event detail includes organizer, official registration URL, date/time zone, location, agenda and source check.
- Governance votes, unlocks, token sales and conferences may appear as distinct event types.
- Distinguish scheduled, postponed, cancelled and unverified events.

## Screen 15 — Workspace

- Tabs: Watchlists, Saved filters, Notes, Alerts, Team activity, Research collections.
- Personal/private content is owner-scoped.
- Team-shared content clearly indicates organization visibility and role permissions.
- Alert builder includes entity, metric/event, condition, threshold, frequency and delivery channel; show “not configured” until delivery is actually working.
- Audit history for team actions; never expose private member notes to public pages.

## Reusable interaction rules

- Clicking an entity name opens its canonical profile, not an unrelated generic modal.
- Source indicators open a source drawer with publisher, canonical URL, retrieval date and claim association.
- Filters are reflected in the URL where safe and shareable; private filters remain private.
- Loading states retain the last successful data only when clearly marked stale.
- Errors preserve user input and provide retry.
- Empty states distinguish no matching records, no coverage, no permission and feature not configured.
- Every primary action has a keyboard-accessible equivalent.
- Do not create actions that imply unsupported backend operations.

## Sign-off checklist

- [ ] Desktop wireframes reviewed for all 15 screens.
- [ ] Mobile wireframes reviewed for all 15 screens.
- [ ] Shared component states designed.
- [ ] Entity relationship and evidence patterns consistent.
- [ ] Provider licensing and source provenance represented.
- [ ] Existing backend mapping approved per screen.
- [ ] Prototype-only and unimplemented capabilities visibly labelled.
- [ ] User approves design before frontend implementation.


## Screen 17 — Company & Workspace

### Purpose and boundary
- Organization workspace for product identity, team access and shared research operations.
- Clearly separate NEXORA's product/project profile from legal incorporation, registration, statutory address and other legal-entity claims.
- Private organization membership and profile state are loaded only after authentication and server/database authorization.

### Desktop layout
- Header identifies the Organization area and displays current private workspace connection state.
- Organization identity card: organization name/slug, product description, profile draft/published state and membership role.
- Profile editor: tagline, about, mission, website and public contact. Public visibility is owner-controlled; public fields are explicitly distinguished from legal/registration details.
- Team administration: invitation by confirmed email, role selection, one-time invitation link, members, pending invitations and organization audit events.
- Product architecture card separates:
  - Existing research foundations: ecosystems, projects, tokens, funding research, evidence/sources, watchlists and research notes.
  - Roadmap/data-dependent areas: token sales/launchpads, exchange history, wallet/on-chain, DeFi pools, opportunities, unlocks and performance.
  - Partially implemented publishing/operations: editorial approval, public reports, alert delivery and team research collections.
  - Provider permission gates: attribution, freshness, verification and commercial display/republication rights.
- Access model documents owner, administrator, research editor, researcher and viewer. Role assignment is not a claim that every role-specific workflow is complete.

### Mobile layout
- Stack organization identity, profile and membership cards.
- Invite form becomes single-column; member and audit rows stack vertically.
- Keep public-visibility controls and role-sensitive actions visibly distinct.
- Preserve the private/public boundary and role authorization labels.

## Screen 18 — Admin & Operations

### Purpose and boundary
- Restricted operational-readiness and governance view, not a platform superuser console.
- Organization membership administration remains in Company & Workspace.
- Platform-wide identity controls, provider secrets, database operations, ingestion triggers and production configuration remain server-side and are not exposed as client controls.

### Desktop layout
- Header and boundary notice establish restricted/read-only scope.
- Readiness cards: platform identity protection, read-only ingestion operations, organization-scoped audit coverage and provider permission review.
- Governance panels: provider attribution/redistribution review, human editorial approval, evidence/methodology and public publishing approval gates.
- Security safeguards: backend-only credentials, least privilege, source-specific access controls and production change control.
- Navigation actions lead to existing Sources & Credits, Research Desk, Methodology and Company pages; no unsupported operational action is shown.

### Mobile layout
- Stack readiness cards in two columns where readable, then one column on narrow widths.
- Governance and safeguard rows become stacked cards with status labels and accessible navigation targets.
- No dangerous or privileged controls are introduced on mobile.


### Mobile frame references
- **19 · Mobile Company & workspace** — stacked organization identity, product capability map, team/access summary and organization activity; keeps public visibility and legal-entity boundaries explicit.
- **20 · Mobile Admin & operations** — restricted boundary notice, readiness overview, governance checks and security safeguards; no privileged platform controls.
