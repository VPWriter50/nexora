# NEXORA UX Specification — Responsive System & Data Contracts

Status: design specification; not a production implementation.
Branch: design/a-to-z-intelligence-ux
Product principle: one evidence-first intelligence graph, not disconnected crypto directories.

## 1. Responsive experience

### Desktop (1440px reference)
- Persistent left navigation: 248px expanded, 72px collapsed.
- Top utility bar: global search, command shortcut, market status, notifications, account.
- Main content max width 1440px; 24px page gutters; 16px grid gap.
- Data-dense tables remain tables; prioritize sortable columns, sticky headers, compact/comfortable density, column visibility and saved filters.
- Right-side context drawer for sources, methodology, entity relationships and quick actions. Drawer must not obscure the primary table on wide screens.

### Tablet (768–1023px)
- Sidebar collapses to icon rail; labels available on hover/focus.
- KPI grid becomes two columns.
- Right drawer becomes full-height overlay.
- Tables expose a curated default column set and horizontal scroll only inside the table container, never on the page.
- Filters move into a filter-sheet with active-filter count and clear-all.

### Mobile (320–767px)
- Replace desktop sidebar with bottom navigation for Home, Discover, Markets, Workspace and a More sheet.
- Top bar retains brand, global search trigger and account/avatar; no dense multi-row header.
- KPI cards use a 2-column grid at 360px+, one column below 360px when labels would wrap or values clip.
- Charts become horizontally scrollable only within their own plot viewport; provide a textual summary and selected-period control.
- Tables transform into stacked entity rows/cards on narrow screens; never squeeze 8–12 columns into unreadable microtext.
- Filter controls open a bottom sheet; selected filters remain visible as removable chips above results.
- Detail pages use a sticky compact entity header and horizontally scrollable tab strip.
- Actions must have 44px minimum touch targets, visible focus states and adequate spacing.
- Avoid hover-only disclosure; all actions must be tap and keyboard accessible.

## 2. Global component catalogue

| Component | Required states | Behaviour |
|---|---|---|
| Global search | idle, focused, loading, results, no results, error | Search entities and content; group by type; keyboard navigation |
| Metric card | normal, positive, negative, neutral, stale, unavailable | Value, unit, period, source/time context; no color-only meaning |
| Data table | loading, populated, empty, stale, partial, error | Sort, filter, paginate, density, column controls |
| Filter bar | default, active, expanded, disabled | Chips, clear-all, saved views |
| Entity header | verified, partially verified, unverified, archived | Identity, type, canonical links, last updated |
| Source drawer | loading, source available, inaccessible, superseded | Publisher, URL, captured date, claim linkage |
| Evidence badge | verified, corroborated, disputed, unverified, expired | Always include text label and explanation |
| Timeline | populated, empty, partial | Chronological milestones with provenance |
| Relationship graph | populated, sparse, unavailable | Explain relationship type and source; no inferred links presented as facts |
| Alert editor | draft, invalid, active, paused | Preview trigger and delivery channel |
| Chart | loading, populated, no data, stale, error | Period selector, units, source, textual summary |
| Toast/banner | success, warning, error, informational | Actionable message; never hide critical failure |
| Empty state | no data, no access, not configured | Explain why empty and the next valid action |
| Skeleton | loading | Match final geometry; no fabricated data values |

## 3. Evidence and freshness semantics

Use explicit text labels, not color alone:
- **Verified:** claim checked against an authoritative primary source or approved verification process.
- **Corroborated:** multiple independent sources support the claim, but it is not formally verified.
- **Unverified:** source exists but claim has not passed review.
- **Disputed:** credible sources conflict; show the disagreement.
- **Expired:** time-sensitive evidence is outside its validity window.
- **Unavailable:** no usable source/data is currently available.

Every time-sensitive metric should expose as_of, provider/source and freshness state. A missing value is an em dash with a reason; never silently substitute zero. Historical snapshots must be distinguished from live values. ROI views must distinguish quoted, theoretical, vesting-adjusted and executable estimates; never imply that a hypothetical return was realized.

## 4. Screen-to-data mapping and implementation boundaries

This is a conceptual mapping to the current NEXORA foundation; it does not assert that every source, view or feature already exists.

| Screen/domain | Existing foundation to reuse | New capability required |
|---|---|---|
| Home | market snapshots, ecosystems, projects, watchlists | configurable widgets, unified activity aggregation |
| Discover | projects, ecosystems, tokens, research catalogue | cross-entity search index and relevance ranking |
| Markets | market snapshots, provider ingestion | robust screener API, exchange/pair coverage, saved screens |
| Project profile | projects, evidence, founders, funding, metrics views | canonical profile aggregation and relationship graph |
| Fundraising | funding rounds, investors, evidence | round verification, valuation/allocation fields, investor profiles |
| Token sales / launchpads | campaigns and research records where present | sale events, launchpad entities, terms, eligibility, vesting schedules |
| Exchanges | token/market data where licensed | exchange and market-pair registry, listing history, venue quality methodology |
| Wallets / on-chain | current foundation is insufficient for a complete product | wallet indexer, entity labels, attribution evidence, holdings and transfer history |
| DeFi | DefiLlama snapshots and protocol metrics | protocol registry, pool/market coverage, yield methodology and licensed feeds |
| Opportunities | campaign/testnet-related research data where present | normalized opportunity lifecycle, eligibility and reward verification |
| Unlocks / ROI | token unlocks and market snapshots | allocation-aware performance engine, fees/liquidity/vesting assumptions |
| Research / media | sources, evidence, internal feeds, research records | editorial workflow, public publishing controls, authoring and syndication rights |
| Events | governance and official feeds | event registry, calendar, organizer/source verification |
| Workspace | owner-scoped watchlists and private notes | saved filters, alert delivery, user/team preferences |

## 5. Entity profile templates

All entity pages share a common header and evidence panel, then add type-specific tabs.

### Project / protocol
Overview; metrics; team; investors; funding; token; ecosystem; integrations; governance; security; news; evidence.

### Token
Overview; markets; exchanges; tokenomics; unlocks; holders/on-chain (only when supported); project; governance; evidence.

### Founder / team member
Biography; current and past projects; roles; public links; funding relationships; source timeline. Do not infer identity or employment from weak matches.

### Investor
Portfolio; funding activity; sectors; stages; co-investors; disclosed thesis; evidence. Clearly separate self-reported portfolio claims from verified rounds.

### Exchange
Overview; supported markets; listing history; volume/liquidity metrics; announcements; methodology and provider coverage.

### Launchpad
Overview; sale calendar; historical launches; terms and eligibility; disclosed performance; methodology; evidence.

### Wallet
Address/network identity; balances and transfers; labelled counterparties; attribution confidence; source coverage. Unknown address is not automatically a person or organization.

## 6. Interaction and accessibility acceptance

- All navigation, tabs, filters, dialogs and menus are keyboard operable.
- Focus is visible and not obscured by sticky headers or drawers.
- Contrast meets WCAG 2.2 AA for normal text and meaningful controls.
- Color is never the sole carrier of gain/loss, verification or error state.
- Tables expose accessible headers and meaningful row labels.
- Chart summaries expose key trend and selected period in text.
- Respect reduced-motion preferences.
- At 320px viewport width, no document-level horizontal overflow.
- Loading, empty, stale, partial and error states are designed for every data-driven screen.
- User-private notes/watchlists never leak into public routes or other accounts.

## 7. Delivery gates

1. Review this responsive system and approve the visual language.
2. Complete desktop/mobile wireframes for each major domain and entity type.
3. Map each screen to actual database views, provider contracts, permissions and licensing.
4. Build reusable UI components and one vertical slice at a time.
5. Test signed-out, signed-in, no-data, stale-data and failure states.
6. Deploy only after review; production database, authentication and public visibility boundaries require separate explicit approval.

## 8. Non-goals for the design pass
- Do not fabricate live prices, projects, investors, wallets, campaigns, news or ROI.
- Do not expose internal review feeds publicly.
- Do not imply that a UI mockup proves an integration exists.
- Do not use provider data beyond its approved terms.
- Do not weaken RLS or move privileged credentials into browser code.

## Shared community and Premium controls

- The desktop shared navigation includes a compact profile-link group for **X / Twitter**, **LinkedIn**, and **Telegram**, followed by a visually distinct **Explore Premium** CTA.
- Mobile keeps the bottom navigation focused on core destinations; the **More** drawer contains the same three profile buttons and Premium CTA.
- Treat social buttons and Premium CTA as reusable components with shared typography, spacing, radii, semantic color tokens, and focus states.
- Official profile URLs and the Premium destination are owner-supplied configuration, not design assumptions. Until confirmed, keep placeholders visibly marked in design notes and do not ship dead links.
- Implemented controls must expose descriptive accessible names, keyboard focus, minimum 44px mobile hit targets, and verified destinations. Premium must communicate its actual availability and pricing accurately.

