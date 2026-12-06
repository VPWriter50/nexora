# Figma Build Blueprint — Project Intelligence Dossier

Date: 2026-12-05
Target Figma file: `NEXORA — A to Z Crypto Intelligence UX`
Target page: `NEXORA Screens`
Existing design file key: `8ilelrd6BnfzLylAvnzuLp`
Status: desktop and mobile frames have since been created and visually inspected on 2026-12-06. Targeted overflow fixes are complete; content-completeness review and owner approval remain pending.

## 1. Existing canvas inspection

The supplied file and page are confirmed. The page currently contains these top-level frames:

- 01 Home dashboard — 1440×960
- 02 Discover — 1440×960
- 03 Market screener — 1440×960
- 04 Entity profile — 1440×960
- 05 Mobile home dashboard — 390×844
- 06–15 desktop product screens
- 16 Mobile More drawer
- 17 Company & workspace — 1440×960
- 18 Admin & operations — 1440×960
- 19 Mobile Company & workspace — 390×844
- 20 Mobile Admin & operations — 390×844

The current `04 · Entity profile` frame is token-centric (Ethereum · ETH), includes token metrics and Tokenomics/On-chain/Exchanges tabs, and uses illustrative market values. It is not a suitable project research dossier without a separate project-specific screen. Preserve it rather than repurpose it.

The existing navigation already includes Projects and the product has a dark-first visual direction. The new frames should reuse the established NEXORA shell, sidebar, top header, card language, typography and status-chip treatment rather than introduce a new design system.

## 2. New frames to add

Place two new top-level frames on `NEXORA Screens` without moving or resizing existing frames:

| Frame | Canvas position | Size | Purpose |
|---|---:|---:|---|
| 21 · Project Intelligence dossier | x=18000, y=0 | 1440×960 | Desktop research dossier |
| 22 · Mobile Project Intelligence dossier | x=18000, y=1100 | 390×844 | Mobile dossier |

Frame names and numbering are provisional until the canvas write is completed. Do not overwrite frame 04 or any existing screens.

## 3. Desktop frame 21 — layout specification

### Shell and header
- Reuse the existing 218 px left navigation rail, with Projects active.
- Main content starts at x=218 and uses the existing 28 px page inset.
- Page header: breadcrumb `Intelligence / Projects / Project dossier`; title `Project Intelligence`; subtitle `Evidence-linked research profile`.
- Top-right status chips: `AUTHENTICATED RESEARCH` and `SOURCE-LINKED`. Do not use a blanket `VERIFIED` badge.
- Header action: `Add to watchlist`. Secondary action `Add private note` only if the existing action is wired; otherwise omit it from the interactive design or annotate as a prototype.

### Project identity card
- Full-width identity surface, approximately 1166×150 px.
- Leading 48 px monogram placeholder (neutral shape, not a fabricated logo).
- Fields: `Project name`, sector/sub-sector, project stage, project status, last updated.
- Official website / docs / GitHub / X / Discord appear only as icon+label links when a safe HTTP(S) URL exists. Otherwise show `Not recorded`.
- One-line description; wrap to two lines, then truncate only with a visible expand affordance.
- Do not show token price, market cap, TVL, ROI or other market metrics in this research dossier.
- Do not use invented company/project facts as sample content.

### Main body
Use a 12-column content grid with an 8-column primary area and 4-column trust rail; 16–20 px gutters.

Primary area:
1. Tabs: Overview · Evidence · Funding · Team · Sources.
2. Overview card: project description, classification, ecosystem links and available official resources.
3. Evidence list: one claim per card, each with verification state, confidence (separate field), evidence type, publisher/source, retrieved timestamp, and safe source link.
4. Funding and Team use compact tables/cards with explicit empty states when no records exist.

Trust rail:
- Evidence records: count from returned rows only.
- Verification distribution: Verified / Pending / Disputed / Unverified / Unknown, only where the data model supplies those states.
- Source coverage: records with a safe source URL / total records.
- Latest retrieval timestamp.
- Stale evidence indicator when age can be calculated from a stored timestamp and an explicit freshness threshold.
- Scope note: `Research catalogue data. Coverage may be incomplete; record presence does not imply independent verification.`

### Evidence card hierarchy
- Claim text (primary)
- Verification status chip (not a confidence proxy)
- Confidence score/level (only if present)
- Evidence type and reliability (only if present)
- Source/publisher with external-link affordance only for a validated HTTP(S) URL
- Retrieved timestamp and created timestamp, labelled distinctly
- Contradiction indicator only when multiple linked records actually disagree; never select a winner automatically

### Empty and missing states
- No evidence: `No evidence records are linked to this project yet.`
- No funding: `No funding rounds recorded for this project.`
- No founders/team: `No team records linked to this project.`
- Missing field: `Not recorded` or `Not disclosed` according to the field meaning.
- Missing source URL: source/publisher label remains plain text; do not fabricate a link.
- Loading/error states must be designed separately from empty states.

## 4. Mobile frame 22 — layout specification

- Canvas frame 390×844, matching frames 19–20.
- Reuse the current mobile top bar and five-item bottom navigation pattern.
- Content inset: 16 px; single-column layout; no desktop trust rail beside content.
- Header: back-to-Projects, small section label, project name and a compact last-updated label.
- Keep Add to watchlist visible in the identity card; other actions move into a labelled overflow only if implemented.
- Horizontally scrollable tabs with a visible active state and 44 px minimum touch targets.
- Trust summary appears as a compact stacked card before the evidence list.
- Evidence cards stack vertically; source details remain visible without requiring hover.
- Funding and Team are stacked cards, not compressed desktop tables.
- Use a bottom-sheet/full-screen source detail treatment only if the source interaction is explicitly prototyped; otherwise use a normal safe external link.
- Ensure 320 px narrow-width wrapping; no horizontal page overflow.

## 5. Visual system and fidelity rules

- Match the existing dark-first NEXORA screens and reuse their established colors, type styles, card surfaces, border radii, spacing and status chips.
- Do not introduce new palette values if existing file styles/tokens are available.
- Search existing components/variables before creating new assets. If the file has no reusable variables, keep any one-off visual styling consistent with the nearest existing screen and document the gap rather than silently inventing a token system.
- Prefer auto-layout for all content groups and repeated evidence/funding/team cards.
- Componentize repeated evidence cards, status chips, metadata rows and buttons if the file's existing component area supports this.
- Use text labels alongside status colors; color alone must not encode verification.
- Keep contrast, keyboard focus and text hierarchy consistent with the existing responsive system.

## 6. Data and safety binding

The eventual UI is restricted to the existing authenticated views:

- `v_research_project_catalog`
- `v_research_project_evidence`
- `v_research_project_funding`
- `v_research_project_founders`

The design must not imply new schema fields or new permissions. Display only fields already exposed to the authenticated user. Re-check view definitions, grants and RLS read-only before implementation.

Do not design or imply:
- public anonymous access to private research data
- direct provider/API calls from the browser
- unapproved market/TVL/price feeds
- AI-inferred founder biographies or fabricated project summaries
- a global project verification badge based on record presence
- a complete funding history from a partial catalogue
- new database tables, policies, functions, ingestion jobs or production controls

## 7. Acceptance before implementation

- [ ] Frames 21 and 22 added without changing existing frame IDs or dimensions.
- [ ] Desktop and mobile share the established NEXORA visual system.
- [ ] Every metric/claim has an identified data source or is omitted.
- [ ] Missing, empty, stale, disputed and unavailable states are distinct.
- [ ] Verification and confidence are separate.
- [ ] External links are safe HTTP(S) links only.
- [ ] Mobile layout works at 320–430 px.
- [ ] Full-frame screenshots reviewed for clipping, overlap, typography and hierarchy.
- [ ] Figma file has editable native layers; no flattened screenshot masquerades as the design.
- [ ] Only after visual sign-off: implement in the frontend branch and add automated tests.

## 8. Tooling and current frame status

The two target frames now exist on the `NEXORA Screens` page:

- `21 · Project Intelligence dossier` — node `48:308`, 1440×960.
- `22 · Mobile Project Intelligence dossier` — node `48:400`, 390×844.

A limited visual review on 2026-12-06 corrected clipped research-coverage copy and a data-scope note that extended beyond its card. The latest full-frame screenshots show those copy/layout defects resolved. The review did not validate every responsive width, keyboard/focus behavior, source-list detail state, or authenticated browser behavior. See `docs/PROJECT_INTELLIGENCE_DOSSIER_QA_PLAN_2026-12-05.md` Section 12 for the recorded result and remaining gaps.

Do not upgrade or spend credits to continue. Preserve frame 04 as the token-centric entity profile. Frontend implementation remains gated on owner design approval and completion of the Sources state specification.


## 9. Sources-state follow-up — 2026-12-06

A separate desktop Sources frame was started as **23 · Project Sources · desktop** (node `51:218`). The concept includes a source register, publisher and retrieval metadata, linked-claim references, and a selected-source detail panel. All displayed records/domains are illustrative placeholders and are not live project facts.

The first pass left the Sources content outside the intended main-content bounds. The correction attempt was blocked by the Figma MCP Starter-plan call limit before the frame could be repaired or visually checked. Do not treat frame 23 as a completed screen. The original dossier frames 21 and 22 remain the canonical dossier drafts; a mobile Sources state has not yet been created.

### Recovery checklist

- [ ] Reopen frame 23 and reposition its content within the desktop main-content region.
- [ ] Confirm the Sources tab is active and the original shell is intact.
- [ ] Create a distinct 390×844 mobile Sources frame without overwriting frame 22.
- [ ] Replace or clearly mark all illustrative records as placeholders; do not invent live sources.
- [ ] Inspect desktop and mobile full-frame screenshots for clipping, overflow and hierarchy.
- [ ] Check 360 px and 320 px responsive behavior, keyboard focus, horizontal tab scrolling and touch targets.
- [ ] Update the QA plan after the visual checks, not before.

**Gate:** Sources-state design remains incomplete. Do not begin frontend implementation until the desktop and mobile states are corrected, validated, mapped to verified data fields, and approved by the owner. No paid Figma upgrade is authorized or required for this recovery.


### Recovery attempt update — 2026-12-06

The Sources tab active indicator and selected-source verification-note width were corrected in Figma. The content frame's position did not respond to direct x/y or relative-transform updates. Metadata confirms it remains at x=1440, y=0 as a child of the desktop root, outside the 1440 px frame. Reparenting it into Main content was attempted but blocked by the Figma MCP Starter-plan call limit. The Sources frame is still not visually valid; resume with a structural reparent into Main content, then inspect a full-frame screenshot. Do not upgrade or incur a charge.
