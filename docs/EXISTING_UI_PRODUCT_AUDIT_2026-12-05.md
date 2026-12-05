# NEXORA Existing Product UI Audit — Baseline

Audit date: 2026-12-05
Audited source: main branch index.html at SHA efb7a9f3c5746c37edc9588af6ac7e42f8e82b58 and README.md at the same branch snapshot.
Scope: static frontend structure, navigation/section alignment, visible implementation signals, documented product/data boundaries. This is a source inspection, not an authenticated browser usability test.

## Executive assessment

The current application is a useful dark-mode research workspace and functional foundation, but it is not yet an A-to-Z crypto intelligence terminal. The strongest implemented areas are ecosystem/token registry access, public reference/market datasets with restrictions, authenticated research catalogue, owner-scoped watchlists and notes, and organization/company administration. Several named product areas are intentionally prototypes or research shells.

The biggest UX issue is not simply visual polish: navigation and page architecture reflect the current research workspace rather than the intended connected intelligence lifecycle. The next redesign should reorganize around user questions and linked entities, while preserving the current security boundaries.

## Structural audit

- Frontend: one static index.html with embedded CSS and JavaScript; no package build step is required.
- Source size at audit: 190,819 characters.
- Navigation entries: 22.
- Main page sections: 23, including the public-company route.
- All 22 navigation IDs resolve to a section; public-company is a route-only section with no sidebar entry.
- No duplicate HTML IDs detected by a source-level scan.
- 59 named JavaScript functions.
- 23 inline onclick attributes; these are maintainability/accessibility debt to progressively replace with registered event listeners and semantic controls.
- Existing responsive breakpoints: 1050px and 720px. Current mobile navigation becomes a horizontally scrolling sticky sidebar rather than a purpose-built mobile navigation model.
- Existing visual language: dark navy, blue/violet/teal accents, rounded panels, cards and tables.

## Current navigation and implementation status

| Current page | Current role | Audit status | UX/product action |
|---|---|---|---|
| Overview | Registry counts, candidate feed, priority projects, provider status | Foundation with mixed sample/research content | Rebuild as configurable intelligence dashboard; remove any ambiguous sample feed from live claims |
| Discover | Project cards, search, sector and lifecycle filters | Working project discovery foundation | Add global entity search and richer filters |
| Ecosystems | Ecosystem registry, category/token metadata, TVL withheld | Working registry screen | Add ecosystem profiles, relationships and source/freshness details |
| Intelligence | Authenticated curated project catalogue, evidence, funding, founders | Strongest research product foundation | Promote to canonical project intelligence profile |
| Watchlist | Saved projects, cloud sync | Implemented workspace foundation | Add cross-entity watchlists and saved views |
| Research notes | Owner-scoped private notes | Implemented private workspace foundation | Improve linking notes to entities and sources |
| Company | Organization profile and team management | Implemented with owner/admin boundaries | Keep separate from public project intelligence; improve member permissions UX later |
| Markets & DeFi | Public/reference market data and provider-derived content | Partial, rights-restricted | Separate market data from DeFi analytics; expose only licensed datasets |
| Funding & backers | Funding and investor research | Partial; funding foundation exists | Expand round taxonomy, investor profiles and evidence quality |
| Testnets | Opportunity research page | Prototype/specification boundary | Do not imply complete searchable opportunity inventory |
| Airdrops | Opportunity research page | Prototype/specification boundary | Build verified campaign lifecycle and eligibility model |
| Token launches | Token-sale research page | Prototype/specification boundary | Build ICO/IDO/IEO/launchpad event model |
| Token intelligence | Token registry and token context | Partial foundation | Add tokenomics, unlocks, exchange markets and evidence tabs |
| Lifecycle tracker | Project stage/milestone research | Partial foundation | Use sourced milestone timeline and confidence semantics |
| News | Official feed and editorial research context | Internal review boundary | Never expose internal unreviewed feed items publicly |
| Tools | Provider/integration inventory and curated directory | Directory/inventory separation | Clarify public tools vs internal provider integrations |
| Research desk | Research review workflow | Prototype/partial | Implement review queue and immutable decisions before public publishing |
| Research & reports | Report area | Prototype/specification-only per README | Hide/label planned until publishing pipeline exists |
| Alerts | Alert configuration surface | Prototype/specification-only per README | Build trigger evaluation, delivery, preferences and audit trail |
| Admin | Organization administration and operational controls | Organization team functionality exists; broader ops remain partial | Keep security-critical controls server-side; clearly label unavailable operations |
| Sources & credits | Provider inventory, terms and attribution | Documentation foundation | Make permissions, attribution and freshness discoverable |
| Methodology | Research and metric methodology | Documentation foundation | Publish methodology alongside each relevant metric and ranking |

## Data and capability reality

### Existing foundations documented by the project
- 59 public database tables with RLS enabled.
- Anonymous browser reads restricted to approved columns on four public tables: ecosystems, ecosystem_metrics_snapshots, tokens and token_market_snapshots.
- Authenticated research catalogue uses five read-only security-invoker views: project catalogue, evidence, founders, funding and latest metrics.
- Private workspace tables include user profiles, owner-scoped watchlist items and research notes.
- Scheduled server-side ingestion includes market snapshots, chain registries/metrics, governance, project discovery, protocol metrics, official feeds and network telemetry.
- Funding rounds, investors, token unlocks, evidence, research records and campaign-related structures exist in varying maturity.
- Official feed items are internal_review_only and unreviewed; automated ingestion is not verification or permission to republish.

### Not yet a complete A-to-Z product
- Comprehensive testnet, airdrop and token-sale listings.
- Complete ICO/IDO/IEO/launchpad directory and sale calendar.
- Exchange entity directory, complete listing/delisting history and exchange quality methodology.
- Wallet indexing, smart-money/whale analysis, attribution and transaction intelligence.
- Complete DeFi market/pool/yield intelligence under approved provider rights.
- ROI/performance engine with vesting, allocation, fees, liquidity and executable-return assumptions.
- Public editorial approval and report publishing workflow.
- Production alert trigger evaluation and delivery.
- Full operational admin controls and permission matrix across every research capability.

## UX defects and opportunities

### Priority 0 — preserve trust and clarify status
1. Clearly distinguish live database records, static explanatory copy, sample content, draft work and unavailable features.
2. Replace hard-coded counts or feed labels with live source-bound values or explicitly mark them as examples.
3. Keep empty datasets empty; show why unavailable, not a fabricated zero or sample record.
4. Make freshness, source, verification and provider-rights status visible at point of use.
5. Preserve private notes, watchlists, internal feed items and operational data boundaries.

### Priority 1 — information architecture
1. Replace current navigation taxonomy with the target domains: Home, Discover, Markets, Projects, Fundraising, Token Sales & Launchpads, Exchanges, Wallets & On-chain, DeFi, Opportunities, Performance & Unlocks, Research & Media, Events, Workspace.
2. Use a shared global search across projects, tokens, founders, investors, exchanges, launchpads, wallets and research content.
3. Make project/token/investor/exchange/launchpad profiles share a common entity header, evidence panel and relationship model.
4. Consolidate duplicate concepts: ecosystem/project/token detail, funding/backers, launches/airdrops/testnets, news/reports/research.

### Priority 2 — visual and interaction system
1. Evolve the current panel/card styling into a consistent hierarchy: page title, contextual summary, key metrics, filters, primary dataset, supporting context.
2. Add consistent table density, sorting, column visibility, saved filters and pagination.
3. Replace mobile horizontal navigation with bottom navigation plus a More sheet.
4. Convert narrow mobile data tables to readable entity rows/cards; allow horizontal scrolling only inside a table/chart container where necessary.
5. Standardize loading, empty, stale, partial, error, permission and not-configured states.
6. Replace inline onclick patterns gradually with accessible event listeners; ensure keyboard access, focus visibility and 44px touch targets.

## Recommended implementation sequence

### Phase A — audit and design freeze
- Approve responsive system and navigation taxonomy.
- Produce complete desktop/mobile wireframes for Home, Discover, Market Screener, Project Profile, Token Profile, Funding, Sale/Launchpad, Exchange, Wallet, DeFi, Opportunities, ROI/Unlocks, Research, Events and Workspace.
- Define a shared component library and semantic design tokens.
- Record each screen's data contract, provider, permission, freshness and empty-state requirements.

### Phase B — safe frontend shell
- Implement navigation, global search shell, responsive layout and design tokens in a feature branch.
- Keep current production pages reachable until parity and review are complete.
- Do not alter database schema, RLS, grants, Auth, provider secrets or public visibility as part of a UI-only pass.

### Phase C — first vertical slices
1. Project profile using the existing five research views.
2. Discover/global search over approved accessible records.
3. Token profile using approved registry and market snapshot fields.
4. Funding profile using existing funding/evidence data, clearly labelling missing fields.
5. Workspace using existing owner-scoped notes and watchlists.

### Phase D — capability expansion
Add launchpad/sale, exchange, wallet/on-chain, DeFi, opportunities, ROI/unlocks, reports and alerts only after their data models, sources, licensing and operational controls are ready.

### Phase E — release gates
- Signed-out and signed-in browser tests with at least two independent accounts.
- Mobile widths 320, 360, 390, 430, tablet and desktop.
- Keyboard and screen-reader checks; WCAG 2.2 AA contrast and focus.
- Empty/stale/partial/error/provider-outage checks.
- RLS and cross-user isolation tests.
- Provider terms and attribution review.
- Privacy, terms, risk disclosure, brand and contact review.
- Explicit user approval before production deployment or any database/security changes.

## Limitations

This audit inspects source code and the project README. It does not establish that every UI control works in a real browser, does not test an authenticated user session, does not verify current third-party API terms, and does not claim that GitHub CI or production deployment was run during this audit. No production code, database, authentication settings or deployment were changed.
