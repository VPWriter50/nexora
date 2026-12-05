# Project Intelligence dossier — design QA plan

**Date:** 2026-12-05  
**Status:** Prepared for design review; not yet executed against a Figma frame or live browser.  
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

- Figma editing is paused until the account's daily tool allowance resets.
- This checklist is a preparation artifact, not proof that the new frames exist or have passed visual QA.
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
