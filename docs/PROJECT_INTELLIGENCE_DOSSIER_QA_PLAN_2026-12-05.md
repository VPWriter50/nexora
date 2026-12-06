# Project Intelligence dossier — design QA plan

**Date:** 2026-12-06 (updated after Figma visual inspection)  
**Status:** Desktop/mobile Figma frames exist and have passed a limited visual-layout review after targeted overflow fixes; content completeness, owner approval, and authenticated browser QA remain pending.  
**Target:** New desktop and mobile Project Intelligence dossier frames in the existing NEXORA Figma file.  
**Scope:** Design and read-only presentation QA only. No frontend implementation, production database changes, provider activation, or deployment.

## 1. Design invariants

- Preserve all existing Figma frames, especially **04 · Entity profile**. It is a token/asset profile and must not be repurposed as a project dossier.
- Add two separate, editable frames: **21 · Project Intelligence dossier** (1440×960) and **22 · Mobile Project Intelligence dossier** (390×844).
- Reuse the existing dark-first NEXORA shell, navigation, typography, spacing, cards, chips, and semantic color tokens.
- Use the dossier for project-level research, not token-market pricing. Do not introduce price, market-cap, volume, TVL, ROI, or unsupported performance metrics.
- Treat the current research views as read-only presentation sources. Do not assume frontend-observed fields constitute the complete database schema.

## 2. Information architecture

Desktop frame:
- Existing navigation/sidebar and page header.
- Project identity: name, sector/sub-sector, project stage, status, description, website and available official project links.
- Tabs: **Overview · Evidence · Funding · Team · Sources**.
- Main content plus a narrow trust/context rail.
- Trust rail: counts derived from available records, verification-status distribution, source URL coverage, latest retrieval timestamp, and stale-evidence indicator. Omit a metric when its denominator or source data is unavailable.
- Evidence cards: claim, verification status, evidence type, reliability, confidence score, source name/link, publisher, retrieved/created timestamps.
- Funding and team sections must distinguish empty datasets from missing or unavailable data.

Mobile frame:
- Existing mobile top bar and bottom navigation.
- Single-column layout, 16px page inset, minimum 44px touch targets.
- Horizontally scrollable dossier tabs with clear active state.
- Stack identity, trust summary, evidence, funding, team, and sources; no compressed desktop two-column layout.

## 3. Data and trust rules

Use only the authenticated research views already identified for this project:
- `v_research_project_catalog`
- `v_research_project_evidence`
- `v_research_project_funding`
- `v_research_project_founders`

Frontend-observed fields (verify exact view definitions and grants before implementation):
- Project: `id`, `name`, `sector`, `sub_sector`, `description`, `project_stage`, `status`, `confidence_level`, `risk_level`, `updated_at`, `ecosystems`, official URLs, and evidence counts.
- Evidence: `project_id`, `claim`, `verification_status`, `evidence_type`, `reliability_level`, `source_url`, `source_name`, `publisher`, `retrieved_at`, `confidence_score`, `created_at`.
- Funding: `project_id`, `round_name`, `amount_usd`, `announced_date`, `status`, `lead_investor`, `investors`.
- Founders: `project_id`, `name`, `role`, `biography`.

Required distinctions:
- **Verification status is not confidence.** Display them separately; never convert one into the other.
- A claim is not verified merely because it has a URL. Preserve the verification state from its source record.
- Show source name, URL, publisher (when present), and retrieval timestamp together.
- Never invent missing dates, sources, biographies, funding values, verification states, or confidence scores.
- Do not calculate a project-level confidence score by averaging unrelated claim scores unless a documented methodology is approved.
- Clearly distinguish **No records**, **Not provided**, **Unavailable**, **Stale**, and **Disputed/Rejected**.
- If a timestamp is absent, say it is unavailable; do not imply freshness.
- Keep source attribution visible at the point where the claim is shown.

## 4. Visual and interaction QA

- Dark navy base; restrained electric blue, violet, and teal accents; avoid excessive gradients/glow.
- Maintain readable contrast for muted metadata, status chips, timestamps, and disabled controls.
- Status chips must include text, not color alone.
- Evidence cards should make the claim and its verification state the first scan targets.
- Long URLs and project descriptions must wrap without horizontal page overflow.
- Tabs, links, and mobile controls must have visible focus and keyboard-accessible states.
- Empty states must explain why content is absent and must not resemble loading or error states.
- Avoid decorative charts when the sample size is too small or the underlying records are unavailable.

## 5. Acceptance checklist

### Desktop
- [ ] Frame is 1440×960 and uses the existing NEXORA shell.
- [ ] Project identity and official links are visually clear.
- [ ] Five dossier tabs are present and have a defined active state.
- [ ] Main content and trust rail have a balanced hierarchy.
- [ ] Evidence cards separate claim, verification, confidence, and provenance.
- [ ] Funding and team empty states are explicit.
- [ ] No token-market metrics appear.

### Mobile
- [ ] Frame is 390×844 and uses the existing mobile shell.
- [ ] No horizontal page overflow at 390px.
- [ ] Tabs are horizontally scrollable and keyboard/focus states are defined.
- [ ] Touch targets are at least 44×44px.
- [ ] Trust, evidence, funding, team, and source details stack in a readable order.

### Trust and safety
- [ ] No fabricated or placeholder facts are presented as real data.
- [ ] Missing, stale, disputed, and empty states are distinguishable.
- [ ] Provenance is adjacent to the claim it supports.
- [ ] No provider feed or unapproved dataset is introduced.
- [ ] No production query, schema, policy, permission, or deployment change is required for the design.

## 6. Implementation gate (after design approval only)

Before any frontend implementation:
1. Inspect exact view definitions, column types, grants, and RLS behavior read-only.
2. Confirm the project selection and evidence/funding/team relationships using existing records.
3. Map each displayed field to an explicitly verified source field.
4. Build against the approved desktop/mobile frames.
5. Run static checks, then browser QA with Playwright and accessibility checks with axe-core.
6. Verify the preview deployment independently; do not merge PR #2 or deploy production without explicit founder approval.

## 7. Current limitations

- The two Figma frames now exist and have been visually inspected; see Section 12 for the limited results.
- The visual review is not a full content, accessibility, interaction, or browser acceptance pass.
- No authenticated browser/device QA is claimed.
- Existing point-in-time project/evidence/funding counts must not be presented as current totals without a fresh, authorized read.


## 8. Confirmed live-data caveats from the read-only audit

The connected production read-only audit recorded the following point-in-time inventory:
- Project catalogue: 363 rows.
- Evidence: 572 rows (21 verified, 551 unverified).
- Funding: 4 rows.
- Founders: 2 rows.
- Evidence confidence: 51 populated values and 521 missing values.

These counts are historical audit observations, not live guarantees. Do not hardcode them into the design or present them as current counts.

### Confidence scale is inconsistent — do not format as a percentage

The audit found values stored both as fractional proportions (for example 0.85) and percentage points (for example 97). The existing generic multiply-by-100 formatter would incorrectly turn 97 into 9700%.

Until the data has an approved normalized scale/unit:
- Do not show a percent sign.
- Do not multiply values by 100.
- Prefer displaying **Scale not normalized** or suppressing confidence in the dossier.
- Never change production values as part of a design-only task.
- Any later formatter must have explicit tests for fractional values, percentage-point values, null, non-finite and out-of-range values.

### Verification and coverage

- Keep verified and unverified evidence visibly distinct. The audit recorded 21 verified and 551 unverified rows.
- Missing confidence must not be rendered as zero; use **Not assessed** or omit the field.
- A source URL does not prove a claim.
- Evidence pagination has since been implemented in the feature branch using deterministic 500-row pages; any displayed total must be labelled as records loaded from the view, not an independent database-wide aggregate.
- Funding and founder coverage is sparse. Never imply comprehensive coverage or a complete funding/team history.

### Authorization boundary

The four dossier views are authenticated-only and have invoker-security posture. Keep the dossier behind sign-in. Do not add anonymous access or query the metrics/quality views, which were not granted to the authenticated browser role in the audit.

## 9. Design decision required

The dossier design must choose one of these safe treatments for confidence until normalization is approved: hide confidence entirely, or show a neutral **Scale not normalized** indicator without rendering the raw number. It must not display a percentage.


## 10. Confirmed current frontend issue — confidence formatter

A source inspection of the current `index.html` confirms the existing project research modal still formats every non-null evidence confidence value with:

```js
Math.round(Number(item.confidence_score) * 100) + "%"
```

This is incompatible with the mixed-scale values recorded in the read-only audit and can produce misleading 9700–9900% displays for values stored as 97–99.

**Implementation blocker:** remove this generic percentage rendering when the approved dossier design is implemented. Until a normalized confidence unit exists, render a neutral **Scale not normalized** label or omit the confidence value. Do not change production data or introduce a guessed conversion.

The current modal also combines the confidence label into the same provenance line as source, publisher and retrieval time. The approved dossier should visually separate provenance from confidence, and should not let confidence styling imply verification.

This finding is source inspection only. No frontend code was changed and no browser test was run.


## 11. Dossier acceptance cases to execute before implementation sign-off

The following cases convert the audit caveats into explicit pass/fail checks. They are test specifications, not executed test results.

### Evidence confidence and verification

| Fixture | Expected presentation | Must not happen |
|---|---|---|
| `confidence_score = 0.85` | `Scale not normalized` or confidence omitted | `85%` unless the source is normalized and unit is explicit |
| `confidence_score = 97` | `Scale not normalized` or confidence omitted | `9700%` or inferred `97%` |
| `confidence_score = null` | `Not assessed` or omitted | `0%`, `0`, or a fabricated default |
| `confidence_score = NaN`, infinity, or non-numeric text | `Not assessed` or omitted | `NaN%`, `Infinity%`, or a runtime exception |
| `verification_status = verified` | Explicit verified status | Confidence alone must not set verified |
| `verification_status = unverified` | Explicit unverified/pending status | Source presence or reliability label must not promote it |
| Unknown or null verification status | Neutral `Status unavailable` / `Unverified` treatment | Unknown status must not inherit green/verified styling |

### Provenance and link safety

- Render source name, publisher, retrieved timestamp and verification status as separate, clearly labelled facts.
- Preserve a source record even if its URL is invalid; show the source label without an active link.
- Accept only absolute HTTP(S) URLs. Reject `javascript:`, `data:`, `file:`, protocol-relative URLs, malformed URLs, and URLs containing username/password credentials.
- Open valid external sources with `target="_blank"` only when paired with `rel="noopener noreferrer"`.
- Long source names, publishers, claims and URLs must wrap without forcing horizontal overflow at 390 px and 360 px.

### Partial and sparse records

- Zero evidence: show an honest empty state and do not infer that the project has no evidence in the world.
- Zero funding: show `No funding rounds recorded`, not `No funding`.
- Zero founders: show `No founder records linked`, not an assertion that the project has no founders.
- Missing amount/date/role/biography: show field-level unavailable states without fabricated values.
- A project with many evidence rows must remain navigable; avoid rendering an unbounded, unpaginated wall of cards on mobile.
- Counts must use the rows actually loaded for the selected project and must not be presented as global database totals.

### Interaction and responsive acceptance

- Desktop 1440 px: identity, navigation, evidence content and trust summary remain visually distinct; primary actions are discoverable without scrolling through every evidence item.
- Mobile 390 px and 360 px: single-column layout, no horizontal page overflow, readable source metadata, and touch targets at least 44 CSS px where practical.
- Keyboard: all dossier tabs, source links and close/back controls are reachable; visible focus is not obscured by sticky navigation or modal boundaries.
- Modal lifecycle: opening a dossier moves focus into it; Escape and the close control dismiss it; focus returns to the originating project action.
- Loading/error: loading indicators are announced; a failed refresh does not replace previously loaded valid data with fabricated empty results.
- Session change: if the signed-in account changes while dossier data is loading, the previous request must not populate the new session's UI.

### Release evidence required

For each executed case, record fixture, browser/version, viewport, result, screenshot or trace reference, and the tested commit SHA. A passing source-level test is not a substitute for browser verification; a passing browser test is not a substitute for two-account authorization testing.


## 12. Figma visual review — 2026-12-06

**File:** [NEXORA — A to Z Crypto Intelligence UX](https://www.figma.com/design/8ilelrd6BnfzLylAvnzuLp/NEXORA-%E2%80%94-A-to-Z-Crypto-Intelligence-UX?node-id=48-308)

**Frames inspected:**
- Desktop: `21 · Project Intelligence dossier`, node `48:308`, 1440×960.
- Mobile: `22 · Mobile Project Intelligence dossier`, node `48:400`, 390×844.

### Fixes applied and visually rechecked

- Desktop trust-rail verification-distribution copy shortened to fit its available width.
- Mobile trust-summary copy shortened to fit the single-column card.
- Desktop data-scope caveat resized to the card width and set to wrap over two lines; the full caveat is now visible.
- Both frames retain the existing dark-first NEXORA visual language, project identity, dossier tabs, evidence cards, funding/team empty states, and the verification-versus-confidence distinction.
- Full-frame screenshots were captured after the changes. The previously observed clipped copy is no longer visible in those screenshots.

### Remaining design acceptance gaps

- The Sources tab is currently a navigation affordance; a dedicated source-list/detail state still needs to be designed with source name, safe URL, publisher, retrieval timestamp, and linked claims.
- Project identity remains generic placeholder copy. Do not mistake this wireframe content for live project data.
- Evidence cards are structural examples; exact source metadata and reliability/confidence presentation still need final data-contract mapping.
- Tablet and narrow mobile widths (360 px and 320 px), focus states, tab scroll behavior, and minimum 44 px touch targets have not been verified.
- No authenticated browser test, screen-reader test, keyboard interaction test, or two-account authorization test has been run.
- Visual owner approval remains outstanding.

### Current gate

**Figma visual layout: partial pass. Design approval: pending. Frontend implementation: still blocked until the owner reviews and approves the design and remaining source-detail treatment is specified.**

No frontend code, Supabase objects, production data, provider configuration, or deployment settings were changed during this Figma pass.


## 13. Sources-state design attempt — 2026-12-06

A separate desktop Sources-state frame was started in the Figma file:
- **23 · Project Sources · desktop**, node `51:218`, intended canvas position x=19500, y=0, 1440×960.
- It contains a source-register concept, illustrative source records, summary counts, and a selected-source detail concept.
- The records and domains shown are explicitly illustrative placeholders, not live NEXORA source data. They must not be treated as factual records or copied into product data.

**Important: this frame is not accepted or ready for review.** The first creation pass placed the Sources content outside the intended main-content bounds. A correction attempt then encountered the Figma MCP Starter-plan call limit before the layout could be corrected or visually validated. The original frames 21 and 22 were not intentionally edited during this attempt. A mobile Sources frame was not completed.

### Required recovery before design review

1. Resume Figma editing when the tool call allowance is available; do not upgrade or incur a charge.
2. Inspect frame 23 and correct the Sources content placement inside the main-content area. Confirm the selected Sources tab is active and the original NEXORA sidebar/header remain intact.
3. Create a separate mobile Sources state at 390×844 with a readable single-column source list and selected-source detail; preserve the existing mobile dossier frame 22.
4. Replace illustrative domains and source metadata with neutral clearly labelled placeholders, or map only to actual verified source records after a separate authorized data review. Never imply that placeholder records are live.
5. Capture one full-frame screenshot for each completed Sources state and inspect clipping, overflow, text wrapping and visual hierarchy.
6. Test responsive behavior at 360 px and 320 px, focus states, tab scrolling and touch-target sizing.
7. Update this QA plan and blueprint only after those checks are actually completed.

### Current gate

**Dossier frames 21–22:** prior visual-layout partial pass remains valid, with owner approval and broader responsive/accessibility QA pending.

**Sources state:** incomplete draft; frame 23 requires correction and visual validation; mobile state not yet built.

**Frontend implementation:** remains blocked pending complete design review and explicit owner approval.

No frontend code, production database objects/data, provider configuration, or production deployment settings were changed by this attempt.


### Recovery attempt update — 2026-12-06

A subsequent Figma session successfully changed the dossier tab label so **Sources** is marked active and constrained the selected-source verification note to the detail-panel width. However, the existing content frame's position remained unchanged after both direct position and relative-transform attempts; the frame is still a child of the desktop root rather than the Main content frame. A final reparenting attempt was blocked by the Figma MCP Starter-plan call limit. No screenshot-confirmed layout correction was achieved. The desktop Sources state therefore remains incomplete and must not be accepted. Do not spend or upgrade to continue.
