# NEXORA Interaction States & Component Specification

Status: design handoff specification; production implementation not started.
Branch: `design/a-to-z-intelligence-ux`
Companion: `PRODUCT_UX_VISION.md`, `UX_RESPONSIVE_SYSTEM_AND_DATA_MAPPING.md`, `CORE_SCREENS_DESKTOP_MOBILE_WIREFRAMES.md`, `EXISTING_UI_PRODUCT_AUDIT_2026-12-05.md`.

## 1. Design-system foundations

Figma pages:
- `NEXORA Screens`: 15 core desktop/mobile screens plus the mobile More drawer (16 frames total).
- `NEXORA Design System`: dark-first foundations board, semantic color references, spacing and radius variables, typography styles and elevation style.
- `NEXORA Components`: reusable component sets and state examples.

Existing semantic color collection remains the color source of truth. New layout tokens are:
- Spacing: 2, 4, 8, 12, 16, 24, 32 px.
- Radius: 6, 10, 14, and pill (999 px).
- Typography: Inter for interface hierarchy; Roboto Mono reserved for dense numeric/identifier data when needed.
- Elevation: restrained subtle shadow; prioritize border and surface contrast over heavy shadows.

## 2. Reusable component inventory

| Component | Variants / states | Expected behaviour |
|---|---|---|
| Button | Primary, Secondary, Ghost × Default, Hover, Focused, Pressed, Disabled | One primary action per major view; secondary actions support it; destructive action uses explicit confirmation. |
| Evidence Status Badge | Verified, Pending, Stale, Unverified | Always paired with source/evidence details; never imply verification merely because a record exists. |
| Input Field | Default, Focused, Error, Disabled | Persistent label, inline validation, clear error message, keyboard support. |
| Search | Idle, Focused, Typing, Results, No results, Error | Search projects, tokens, wallets and other indexed entities; preserve query and filters. |
| Filter chip | Available, Selected, Removable, Disabled | Show active filters and allow one-tap removal; mobile filters open in a bottom sheet. |
| Tabs | Default, Active, Disabled, Overflow | Preserve selected tab when navigating within the same entity; horizontally scroll on narrow screens. |
| Data table | Loading, Populated, Empty, Error | Sortable, sticky header on desktop, visible freshness/source metadata; never fabricate rows. |
| Metric card | Normal, Positive, Negative, Neutral, Unavailable | Show unit, period and timestamp; neutral state when no trustworthy value exists. |
| Entity card | Default, Hover, Selected, Watchlisted | Display entity identity, type, key metrics and evidence/freshness state. |
| Dialog / confirmation | Open, Submitting, Success, Error | Trap focus, Escape closes when safe, explicit destructive confirmation, announce result. |
| Toast / alert | Info, Success, Warning, Error | Non-blocking, accessible live announcement, persistent inline alert for important unresolved errors. |
| Empty state | No data, No matches, Not configured, Access restricted | Explain why empty and give a legitimate next action; do not populate sample facts as live data. |
| Pagination | Default, Active, Disabled, Loading | Keep page/filter/sort state in URL where appropriate; mobile can use load-more. |
| Social profile actions | X/Twitter, LinkedIn, Telegram | Destination placeholders remain unconfigured until launch-day URLs are supplied and approved. |
| Premium CTA | Default, Hover, Focused, Disabled/Coming soon | Keep visible as designed; destination and commercial offer remain unconfigured until the Premium route exists. |

Figma currently contains component sets for Button (15 variants), Evidence Status Badge (4 variants), and Input Field (4 variants). Remaining inventory is specified here and can be added as later component-library batches.

## 3. Interaction rules

### Global shell
- Global search opens from the top bar and is keyboard accessible.
- Desktop sidebar supports expanded and collapsed modes; active route is visually clear.
- Mobile bottom navigation remains Home, Discover, Markets, Workspace, More. More opens the dedicated drawer.
- Social profile and Premium actions live in desktop sidebar and mobile More; they do not displace core product navigation.
- Account and notification menus close on outside click and Escape; focus returns to the trigger.

### Search and filtering
- Search supports entity type, name/symbol, chain/ecosystem, status and relevant source context.
- Debounce input; show a clear loading state and preserve typed query.
- Empty results distinguish “no matches” from “data not available”.
- Filters are applied only after explicit selection or immediate chip interaction; active filters are removable and visible.
- Reset clears only the current filter set, not saved user preferences.

### Entity profiles
- Project, token, exchange, wallet and protocol pages share a consistent identity header and evidence panel.
- Tabs/sections include overview, metrics, activity, related entities, research and sources as relevant.
- Source drawer exposes source name, URL, retrieval time, freshness, claim relationship and confidence/verification state.
- Related-entity navigation must preserve provenance; no relationship is asserted without supporting evidence.

### Tables and metrics
- Loading skeletons preserve the table/card geometry.
- Empty state explicitly says no records are currently available.
- Stale data remains visibly stale; do not silently render it as current.
- Sorting and filtering must not change source provenance or verification status.
- Numeric values carry currency/unit, timeframe and timestamp; ROI must distinguish nominal from executable/realized returns and state assumptions.

### Forms and workspace
- Inline errors appear next to the affected field and are announced accessibly.
- Submission disables duplicate actions and shows progress.
- Success and failure messages identify the outcome without exposing secrets.
- Destructive actions require a confirmation dialog and clearly name the affected resource.
- Private notes and watchlists remain user-scoped; empty workspace is not seeded with invented user data.

### Alerts and notifications
- Notification rows expose event type, entity, trigger, timestamp and read/unread state.
- Alert configuration has separate unsaved, saving, saved and error states.
- No alert is described as delivered unless the delivery system confirms it.

## 4. Responsive behaviour

- Desktop: 1440 px reference, 248 px expanded sidebar, 72 px collapsed rail, 24 px gutters, 16 px grid gap.
- Tablet: collapse sidebar to icon rail; use two-column KPI grid; context drawer becomes full-height overlay.
- Mobile: 390 px reference; 16 px gutters; single-column cards; horizontal entity tabs; tables become stacked records or deliberate horizontal scroll.
- Touch targets: minimum 44 × 44 px for implemented mobile controls.
- Bottom sheets and dialogs must respect safe areas and retain clear close/cancel actions.
- Social links and Premium CTA appear in More drawer; never squeeze them into the fixed bottom navigation.

## 5. Accessibility and keyboard

- All controls have programmatic names; icon-only controls include accessible labels.
- Focus ring is visible and distinct from hover/selected state.
- Color is never the only indicator of status; pair it with text/icon/label.
- Text and interactive contrast target WCAG 2.2 AA.
- Dialogs trap focus, support Escape where safe, and restore focus on close.
- Tables use meaningful headers and preserve readable order on mobile.
- Loading, validation, success and error changes are announced through appropriate live regions.
- Respect reduced-motion preference; avoid motion as the only state cue.

## 6. Data trust and empty-state gates

- `Verified` means the evidence has passed the defined verification process, not merely that it came from an official-looking source.
- `Pending` means review is outstanding; do not present it as a verified claim.
- `Stale` means the freshness window has expired; display last-updated time.
- `Unverified` means claim/source has not met verification requirements.
- Internal-review news and feeds remain private until editorial approval and republishing rights are established.
- Demo/illustrative figures must be labelled as such. Production UI must never disguise them as live data.
- If no data exists, show an honest empty state. Never invent projects, funding, founders, ROI, listings, wallet activity or alert delivery.

## 7. Social and Premium destination configuration

The visual controls are present in the desktop shell and mobile More drawer. Their destinations are intentionally unset because these profiles and Premium page do not exist yet.

Launch-day configuration checklist:
1. Supply and verify the official X/Twitter profile URL.
2. Supply and verify the official LinkedIn profile URL.
3. Supply and verify the official Telegram profile URL.
4. Create and approve the Premium landing/pricing/upgrade destination.
5. Confirm each link opens the intended destination and has accessible link text.
6. If Premium is not ready at launch, show an honest coming-soon/waitlist state; do not route to a dead checkout.

No destination should be fabricated or enabled before the owner supplies it.

## 8. Design acceptance checklist

- [ ] All 16 core screens reviewed at desktop/mobile dimensions.
- [ ] Desktop sidebar and mobile More contain consistent social and Premium actions.
- [ ] Buttons cover all five interaction states and three hierarchy styles.
- [ ] Evidence badges show distinct labels and meanings.
- [ ] Inputs show default, focus, error and disabled states.
- [ ] Search, filter, tabs, tables, metrics, forms, dialogs, alerts and empty states are specified.
- [ ] Responsive layout and 44 px mobile target rules are documented.
- [ ] Keyboard navigation, focus, contrast and screen-reader states are checked.
- [ ] Every data-bearing component has freshness/provenance treatment.
- [ ] Empty datasets remain empty; illustrative data is labelled.
- [ ] Social and Premium URLs remain launch-day configuration items.
- [ ] Product owner approves the complete design before implementation begins.

## 9. Scope boundary

This document and the Figma library are design artefacts. They do not implement production interactions, connect destinations, change Supabase/Auth/RLS, alter provider ingestion, or deploy to Cloudflare. Production implementation begins only after the design review/approval gate.
