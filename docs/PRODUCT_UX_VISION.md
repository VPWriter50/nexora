# NEXORA — A-to-Z Crypto Intelligence Product & UX Blueprint

Status: design direction and implementation blueprint  
Branch: design/a-to-z-intelligence-ux  
Scope: product architecture, navigation, interaction design, visual system, and phased delivery  
Constraint: preserve current production behaviour and security boundaries until each implementation phase is separately reviewed and tested.

## 1. Product thesis

NEXORA is an evidence-first, end-to-end crypto intelligence platform. It should connect the full lifecycle of a digital-asset project:

Discovery → team and technology → ecosystem → fundraising → token sale and launchpad → exchange and market activity → on-chain and DeFi activity → unlocks and performance → ongoing research and risk monitoring.

The product should help a user answer:
- What is happening?
- Which project, asset, person, organisation, chain or market is involved?
- What is the evidence and where did it come from?
- What changed, when did it change, and how reliable is the information?
- What is the financial, technical, ecosystem or operational context?
- What should I investigate next?

NEXORA is an intelligence and research product, not a custodial wallet, exchange, brokerage, or execution venue. Portfolio and wallet features should be read-only/analytical unless a future, separately reviewed product decision changes that boundary.

## 2. Competitive reference principles

### CryptoRank — connected deal intelligence
Study its connection between market data and fundraising rounds, investors, token sales, launchpads, team/person profiles, token unlocks and vesting. NEXORA should connect these entities with provenance, confidence, timestamps and lifecycle history rather than presenting disconnected directories.

### CoinMarketCap — fast market discovery
Study its scannable asset rankings, coin detail pages, watchlists, portfolio tracking, alerts, market indicators, DEX discovery, charts and comparison workflows. NEXORA should make large datasets easy to scan, filter, compare and save.

### CoinGape — editorial context and trust
Study its news, research, explainers, reviews, comparisons, interviews, events and transparent editorial standards. NEXORA should connect editorial context to structured entities and primary evidence, with clear separation between unreviewed intake and approved research.

These are product references, not templates to copy. NEXORA's differentiated layer is the unified evidence graph and research workflow across all three domains.

## 3. Product architecture

Use a persistent global shell with a compact primary navigation and contextual sub-navigation. Avoid exposing every feature as a top-level button.

### A. Home
- Personalised intelligence dashboard
- Market pulse and major market indicators
- Watchlist changes and saved entities
- Latest verified developments
- Research tasks and alerts
- Upcoming unlocks, token sales, listings and events
- Data freshness and source-health indicators

### B. Discover
- Global search across projects, tokens, chains, protocols, people, investors, exchanges, launchpads, wallets and research
- Trending and newly discovered entities
- Sector and narrative explorers
- Advanced filters and saved screens
- Entity comparison

### C. Markets
- Coins and tokens
- Market rankings and screeners
- Global market metrics and indices
- CEX and DEX markets
- Trading pairs, volume, liquidity and market depth where licensed
- Derivatives, funding rates and open interest where sourced
- Historical performance and chart annotations

### D. Projects
- Project directory and project profiles
- Protocol and company profiles
- Teams, founders and contributors
- Chains and ecosystems
- GitHub/development activity
- Project lifecycle and milestones
- Governance and security history
- Related tokens, funding, campaigns and research

### E. Fundraising
- Funding rounds by stage
- Investors, funds and portfolio relationships
- Round amounts, valuations, dates and lead/follow roles
- Fundraising trends and sector analysis
- Source-backed funding histories

### F. Token Sales & Launchpads
- ICO, IDO, IEO and other public/private sale formats
- Launchpad directory and profiles
- Upcoming, live, completed, postponed and cancelled sales
- Sale price, valuation, allocation, vesting and token distribution
- Eligibility, registration, whitelist and participation dates
- Historical launchpad performance

### G. Exchanges
- Centralised and decentralised exchange directory
- Listings and delistings
- Trading pairs and markets
- Volume, liquidity and market-quality context
- Exchange announcements and launch campaigns
- Provider/source attribution and data-quality labels

### H. Wallets & On-chain
- Public wallet/address profiles
- Holdings, transfers and transaction histories
- Wallet labels and attribution confidence
- Whale and smart-money watchlists
- Treasury and vesting wallet tracking
- Entity flows and cross-chain activity
- Read-only analytics; never request seed phrases or private keys

### I. DeFi
- Protocols and categories
- TVL and historical changes
- DEX pools and liquidity
- Lending, borrowing and derivatives
- Staking and restaking
- Stablecoins and tokenised assets
- Bridges and cross-chain flows
- Fees, revenue and protocol metrics

### J. Opportunities
- Airdrops and rewards
- Testnets and quests
- Grants and accelerators
- Campaign eligibility and deadlines
- Project participation history
- Clear distinction between official, reported, speculative and expired opportunities

### K. Performance & Unlocks
- ICO/IDO/IEO sale-price performance
- Listing-day, current, ATH and ATL comparisons
- 1D/7D/30D/90D/1Y and since-sale returns
- Token unlock calendar and vesting schedules
- Circulating supply and dilution context
- Launchpad and sale cohort comparisons
- Clearly distinguish nominal price return from realised, executable returns; disclose vesting, allocation, fees, liquidity and eligibility assumptions

### L. Research & Media
- News and official announcements
- Research notes, reports and explainers
- Narratives and sector intelligence
- Governance proposals and votes
- Security incidents, audits and exploit tracking
- Editorial review queue and corrections
- Primary-source citations and evidence trails

### M. Events & Calendar
- Token sales, unlocks and listings
- Governance events and protocol upgrades
- Ecosystem conferences and hackathons
- Grants, application windows and deadlines
- Personal calendar subscriptions and alerts when implemented

### N. Workspace
- Watchlists and portfolios (read-only tracking)
- Saved searches and comparisons
- Research notes and reports
- Alerts and notification preferences
- Personal settings and team workspace
- Admin and source governance controls

## 4. Global navigation model

Desktop:
- Top bar: NEXORA mark, universal search/command entry, global market pulse, alerts, help, account.
- Left navigation: Home, Discover, Markets, Projects, Fundraising, Token Sales, Exchanges, Wallets & On-chain, DeFi, Opportunities, Performance, Research, Calendar, Workspace.
- Each section opens contextual sub-navigation or a compact secondary rail.
- Keep active location, breadcrumbs and page-level actions visible.
- Allow sidebar collapse; persist user preference only after the settings model is available.

Mobile:
- Replace the full sidebar with a compact bottom navigation for Home, Discover, Markets, Research and Workspace.
- Put remaining areas in a searchable More/Explore surface.
- Keep global search accessible.
- Use full-width tables only when necessary; provide card/list alternatives and sticky filter controls.
- Avoid horizontal overflow at 320px and above.

## 5. Visual design system

Direction: premium institutional research terminal, dark-first, restrained and highly legible. Avoid neon overload, excessive gradients, glass effects, and decorative charts without meaning.

### Foundations
- Background: deep navy/ink, with layered surface elevations.
- Surfaces: distinct base, raised panel and selected/hover states.
- Accent: electric blue for primary actions and active navigation; violet for secondary intelligence categories; teal/green for positive or verified states; amber for caution/pending; red only for material risk/error.
- Typography: high-legibility sans serif; tabular numerals for prices, percentages, dates and counts.
- Spacing: consistent 4/8px rhythm; generous section spacing; compact but breathable data density.
- Borders: subtle and consistent; use elevation sparingly.
- Motion: short, purposeful transitions; respect reduced-motion preferences.

### Data visual language
- Always label units, currency, time period and timezone.
- Display source, last-updated time, freshness and coverage near important datasets.
- Use neutral baselines; do not encode unknown data as zero.
- Use explicit states: Verified, Corroborated, Unverified, Disputed, Stale, Internal only, Restricted, Unavailable.
- Charts need a title, legend, axis labels, timeframe and source context.
- Do not use green/red alone to communicate meaning.

### Core components
- Global command/search palette
- Metric cards with definitions and freshness
- Filter bars with active-filter chips and clear-all
- Sortable, column-configurable data tables
- Responsive entity cards
- Entity identity header with type, status, links and watchlist action
- Evidence/source drawer
- Timeline and lifecycle component
- Relationship graph
- Comparison tray
- Alert rule builder
- Empty, loading, stale, partial and error states
- Inline methodology and attribution panels

## 6. Key page experience specifications

### Home dashboard
Lead with a clear market pulse, then personalised watchlist changes, verified intelligence, upcoming events and research tasks. Avoid sample activity presented as live intelligence. Each card should link to the underlying entity or evidence.

### Market screener
A dense but readable table with search, multi-filter, sorting, saved views and column selection. Default columns should be configurable and meaningful: asset, price, 24h change, market cap, volume, liquidity/market coverage, supply and last updated. Do not show fields unless a licensed, current source supports them.

### Entity profile
Use a consistent profile template across projects, tokens, chains, protocols, investors, exchanges and launchpads:
1. Identity and key metrics
2. Overview and current status
3. Timeline and lifecycle
4. Markets/tokenomics or relevant domain data
5. Team, investors and relationships
6. Fundraising, sales, listings and unlocks
7. Development, governance and on-chain activity
8. News and research
9. Evidence and source history
10. Methodology, confidence and corrections

Only show relevant tabs for each entity type; do not show empty tabs as if data exists.

### Fundraising and launchpad tables
Prioritise stage, project, amount, valuation, date, lead investors, sale format, launchpad and source. Provide filters and side-by-side comparison. Every funding/sale record must expose its source and review state.

### Wallet profile
Use a read-only address identity page. Clearly label chain, address, observed period, balance valuation timestamp, token holdings and transaction window. Separate known entity labels from inferred labels and show attribution confidence.

### News and research
Separate incoming/unreviewed feed items from editorially approved content. Provide source, author/publisher, publication time, related entities, category, review state and original link. Internal-only content must never appear in public surfaces.

### ROI and unlock analysis
Show the formula, selected sale price, current/reference price timestamp, allocation assumptions, vesting schedule, unlock amount, liquidity context and caveats. Label nominal and realised performance separately. Never imply a historical ATH was an executable exit price.

## 7. Trust, evidence and data governance

Trust is a product feature, not a footer page.
- Every material claim should be traceable to one or more sources.
- Preserve source URL, publisher, source type, captured time, published time, retrieval time and attribution requirements where available.
- Show confidence and review state separately; a high-quality source does not automatically verify every claim.
- Preserve corrections and historical values rather than silently overwriting material changes.
- Keep internal-review, restricted-license and unapproved-provider data out of public surfaces.
- Never invent placeholder projects, funding, prices, wallet activity, news or research.
- Distinguish missing, unavailable, stale, restricted and zero values.
- Treat provider licensing, attribution, caching and redistribution as release gates for each dataset.
- Keep credentials and privileged keys server-side.

## 8. Delivery roadmap

### Phase 0 — Audit and design freeze
- Inventory every existing route, component, data source and interaction.
- Map current screens to the new information architecture.
- Identify duplicated navigation, dead ends, inconsistent page patterns and misleading sample data.
- Create wireframes for desktop and mobile.
- Approve design tokens and reusable components before changing production UI.

### Phase 1 — Foundation and shell
- Implement design tokens and component primitives.
- Rebuild global header, navigation, search, breadcrumbs and responsive shell.
- Standardise page headers, cards, tables, filters, states and source panels.
- Preserve current routes and access boundaries.

### Phase 2 — Core intelligence experience
- Redesign Home, Discover, Markets, Projects, Ecosystems, Tokens and Watchlist.
- Improve screener/filter/table interactions and entity profiles.
- Add consistent source/freshness/methodology affordances.

### Phase 3 — Deal and launch intelligence
- Upgrade Fundraising, Investors, Token Sales, Launchpads, Exchanges and Unlocks.
- Add dedicated ROI methodology and cohort analysis.
- Implement only where data coverage and rights permit.

### Phase 4 — On-chain and DeFi intelligence
- Build wallet/address profiles, labels, flows and portfolio analytics.
- Expand DeFi protocol, pool, liquidity and cross-chain analysis.
- Maintain read-only wallet boundaries and provider-rights controls.

### Phase 5 — Research, opportunities and workspace
- Improve news intake/review, reports, governance, security, grants, events, alerts and team workflows.
- Add cross-module saved searches, comparisons and research workspaces.

### Phase 6 — Quality and release
- Keyboard accessibility and semantic controls
- Responsive testing at 320, 360, 390, 430, tablet and desktop widths
- Performance and loading-state checks
- Empty/error/stale/partial-data tests
- RLS, authorization and public/private data boundary tests
- Provider attribution and licensing review
- Regression tests for every existing route and authenticated workflow

## 9. Acceptance criteria

A redesign is not complete because it looks attractive. It must:
- Make all major intelligence domains discoverable without overwhelming navigation.
- Preserve existing security, authentication and privacy boundaries.
- Never display invented or unreviewed information as verified.
- Explain source, freshness, units and methodology for material data.
- Work without horizontal overflow on supported mobile widths.
- Support keyboard navigation, focus visibility and accessible labels.
- Have coherent loading, empty, partial, stale and error states.
- Keep current working routes functional until replacements are verified.
- Pass CI and browser regression checks before deployment.
- Keep the production site unchanged until the redesigned phase is reviewed and explicitly promoted.

## 10. Immediate next implementation sequence

1. Complete a route-by-route frontend and data-contract audit against the current main branch.
2. Produce low-fidelity desktop/mobile wireframes for Home, Discover, Market Screener and Entity Profile.
3. Finalise tokens, navigation and reusable table/card/filter patterns.
4. Implement the new shell on a feature branch, then migrate one page at a time.
5. Run visual, responsive, functional and security regression checks before deployment.

The guiding principle: one connected intelligence system, many specialised workflows, one consistent trust and evidence model.


## Design workspace

The first editable Figma wireframe set is available here:

- [NEXORA — A-to-Z Crypto Intelligence UX](https://www.figma.com/design/8ilelrd6BnfzLylAvnzuLp)

Initial screens created:
- Desktop home / market intelligence dashboard
- Desktop Discover
- Desktop market screener
- Desktop token/entity profile with evidence and relationship context
- Mobile home dashboard

The file includes dark-first semantic color variables and editable vector chart artwork. All figures and signal examples are explicitly illustrative placeholders. These are design explorations, not live product data or approved production UI.

Review and next iteration should cover navigation hierarchy, information density, mobile layouts, and the remaining domain screens (fundraising, token sales/launchpads, exchanges, wallets/on-chain, DeFi, opportunities, unlocks/ROI, research/news, events and workspace). Do not promote to the live site until the design and implementation are reviewed.


## Expanded module wireframes

The Figma workspace now includes the next ten desktop module frames:

- Fundraising intelligence: funding rounds, stage/sector filters, evidence coverage.
- Token sales and launchpads: upcoming/live/completed sale states, eligibility, vesting and launchpad directory.
- Exchanges: CEX/DEX discovery, listings/delistings, liquidity and data quality.
- Wallet and on-chain intelligence: address lookup, portfolio, flows and attribution confidence.
- DeFi intelligence: protocols, TVL, stablecoins, DEX liquidity, lending, yield, staking and bridges.
- Opportunities: testnets, airdrops, quests, grants and hackathons.
- Unlocks and ROI: unlock calendar, tokenomics, nominal versus executable ROI methodology.
- Research and media: news, reports, explainers, interviews and editorial review.
- Events calendar: conferences, governance, hackathons and ecosystem milestones.
- Research workspace: private watchlists, saved research, notes, alerts and team workflows.

These frames intentionally use empty/placeholder states where verified datasets or live integrations are not available. They are product wireframes, not claims that these capabilities are already implemented. The current Figma workspace contains 15 top-level screen frames across desktop and mobile.

Next design pass: review content density and hierarchy, build mobile variants for the remaining modules, then define detailed entity-page templates and component states before frontend implementation.
