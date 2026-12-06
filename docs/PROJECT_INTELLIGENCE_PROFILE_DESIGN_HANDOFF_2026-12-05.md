# NEXORA Project Intelligence Profile — Design Handoff

Date: 2026-12-06
Branch: `design/a-to-z-intelligence-ux`
Status: design specification prepared; visual owner approval still required before implementation.
Scope: authenticated project research profile only. No database, Auth, RLS, provider, ingestion, secrets, or deployment changes.

## 1. Objective

Turn the existing authenticated research catalogue into a focused project dossier. A researcher should be able to understand what is known, what is not known, which claims are supported, where sources disagree, and when the underlying evidence was last retrieved.

This is a design handoff, not a claim that the profile is production-complete. The current application already opens a project modal from the catalogue; this proposal evolves that modal into a responsive, navigable dossier while retaining the existing authenticated catalogue as its data boundary.

## 2. User journey

1. Sign in and open Intelligence.
2. Search/filter the authenticated project catalogue.
3. Open a project dossier.
4. Review identity and research posture before reading claims.
5. Navigate to Overview, Evidence, Funding, Team, or Sources.
6. Open the original source in a separate tab when a safe HTTP(S) URL exists.
7. Save a private research note or add the project to the user's watchlist using existing owner-scoped workflows; do not create a new persistence path in this slice.

## 3. Responsive layout

### Desktop (reference 1440 px)

- Keep the existing NEXORA shell and sidebar.
- Dossier opens as a full-page route-like workspace or wide in-app panel, not a narrow centered modal. Preserve a clear Back to Intelligence action.
- Header: project monogram, canonical name, sector/sub-sector, stage, status, and a compact updated-at label.
- Header actions: Watchlist, Add private note, Copy/share canonical URL only if a stable route exists. Do not show inert Compare or Share actions.
- Main content uses a 12-column layout: primary dossier content (8 columns) and trust/context rail (4 columns).
- Primary tabs: Overview, Evidence, Funding, Team, Sources. Hide a tab only when the underlying view has no records and its absence would be clearer than an empty state; otherwise show the tab with a precise “No records linked” state.
- Trust rail: evidence counts by verification state, source-link coverage, latest retrieval, stale evidence count, and data-scope notice.
- Each claim and relationship has an adjacent evidence/source affordance; no global badge should imply all project claims are verified.

### Tablet (721–1050 px)

- Collapse the trust rail below the main content or into a full-height contextual drawer.
- Keep dossier tabs horizontally scrollable.
- Funding and founder lists become stacked cards when table columns no longer fit.

### Mobile (320–720 px)

- Keep compact identity header and Watchlist action visible.
- Tabs scroll horizontally with a visible active state and keyboard-accessible controls.
- Stack all sections into one column; no compressed multi-column dossier layout.
- Evidence/source detail opens as a full-screen sheet or dedicated section with a clear close/back action.
- Minimum touch target 44 × 44 px; respect safe areas and reduced-motion preferences.

## 4. Content hierarchy

### Overview
- Description and canonical project identity.
- Sector, sub-sector, project stage, status, risk level, confidence level, last updated.
- Ecosystem relationships only from the catalogue's linked ecosystem objects.
- Official website, whitepaper/docs, GitHub, X and Discord links only after safe URL validation.
- Clearly label absent fields as “Not recorded” or “Not disclosed”; never infer values.

### Evidence
- Claim text, evidence type, verification status, reliability level, publisher, source link, retrieval date and confidence score when present.
- Keep verification status and confidence score separate.
- Preserve pending, disputed, unverified and unknown values; do not coerce null to verified or zero.
- If there are no linked evidence rows, explain that this is a catalogue coverage gap, not proof that no evidence exists.
- Show source URL unavailable when no safe source URL is stored.

### Funding
- Round name, disclosed amount, announcement date, status, lead investor and linked investors when present.
- Unknown amount displays “Undisclosed”; never estimate.
- Empty state: “No funding rounds recorded for this project.”
- Do not imply a complete funding history.

### Team
- Founder name, role and biography when present.
- Missing biography/role is “Not recorded”.
- Do not infer employment, identity, or current affiliation from names alone.

### Sources
- Source/publisher identity, URL, retrieval timestamp and linked claims, using only fields already exposed through the authenticated evidence view.
- Do not expose raw ingestion payloads, provider secrets, internal operational metadata or review queues.
- Distinguish unavailable source URL from a failed request to the source.

## 5. Existing data contract (observed in current frontend)

The current authenticated loader reads these four views:
- `v_research_project_catalog`
- `v_research_project_evidence`
- `v_research_project_funding`
- `v_research_project_founders`

Fields currently consumed by the profile renderer:
- Project catalogue: `id`, `name`, `sector`, `sub_sector`, `description`, `project_stage`, `status`, `confidence_level`, `risk_level`, `updated_at`, `ecosystems`, `website_url`, `whitepaper_url`, `github_url`, `twitter_url`, `discord_url`, `verified_evidence_count`, `evidence_count`.
- Evidence: `project_id`, `claim`, `verification_status`, `evidence_type`, `reliability_level`, `source_url`, `source_name`, `publisher`, `retrieved_at`, `confidence_score`, `created_at`.
- Funding: `project_id`, `round_name`, `amount_usd`, `announced_date`, `status`, `lead_investor`, `investors`.
- Founders: `project_id`, `name`, `role`, `biography`.

These are frontend-observed fields, not a complete database schema. Before implementation, inspect the current view definitions and grants/RLS for the signed-in role. Do not add fields or query base tables by guessing.

## 6. Trust and state rules

| State | Required presentation |
|---|---|
| Loading | Preserve dossier geometry and announce loading state |
| Loaded | Show only returned records with source/freshness metadata |
| Empty section | Explain “no records linked/recorded”; do not create sample facts |
| Missing field | “Not recorded”, “Not disclosed”, or “Not assessed” according to meaning |
| Stale evidence | Show last retrieval date and stale label; do not hide it |
| Unsafe/missing URL | Render source label as text, not a clickable link |
| Catalogue unavailable | Show an error and retry path; never replace with mock project data |
| Signed out | Require sign-in; never fall back to another user's cached dossier |
| Session changed | Discard stale async responses and clear account-scoped in-memory data |

Evidence verification and confidence remain separate dimensions. A source being official does not automatically verify every claim. Contradictions should be shown side by side when represented by separate evidence records; no automatic winner is selected by the UI.

## 7. Interaction contract

- Open dossier from the existing `data-research-project` action.
- Back action returns to Intelligence and preserves search/filter state.
- Tab changes do not trigger additional provider calls in this slice; data is drawn from the authenticated catalogue cache.
- Source links use validated HTTP(S) URLs and `target="_blank" rel="noopener noreferrer"`.
- Watchlist and private note actions call only existing authenticated, owner-scoped functions.
- All controls have visible focus, accessible names and keyboard operation.
- No destructive action is introduced.
- No “live”, “verified project”, “audited”, “investment grade” or similar broad claim is inferred from record presence.

## 8. Explicit exclusions

- No new Supabase tables, views, policies, grants, functions or migrations.
- No direct provider calls, external feed activation, public data exposure or provider-rights changes.
- No TVL, price, market cap, ROI, unlock, holder, wallet, governance or security metric additions in this slice.
- No AI-generated summaries or inferred founder biographies.
- No public project profile or shareable route until authorization and stable routing are designed.
- No production deployment or PR merge.

## 9. Acceptance checklist

- [ ] Owner approves desktop and mobile dossier layout.
- [ ] Existing project modal is replaced only after visual review.
- [ ] View definitions, grants and RLS are rechecked read-only before implementation.
- [ ] Signed-out, signed-in, two-account and session-switch behavior is tested.
- [ ] Evidence states, missing values, stale records and unsafe URLs are tested.
- [ ] Empty funding/team/evidence states remain honest.
- [ ] Watchlist and note actions remain owner-scoped.
- [ ] Keyboard, focus, screen-reader announcements and 320–430 px layouts are checked.
- [ ] CI passes; manual browser QA is recorded separately.
- [ ] No production change occurs without explicit approval.

## 10. Next implementation sequence after design approval

1. Verify the four view definitions, security-invoker posture, grants and authenticated access path (read-only).
2. Implement the dossier shell and tab navigation using existing catalogue data only.
3. Add accessible evidence/source detail presentation.
4. Integrate existing watchlist and private-note actions without changing their persistence model.
5. Add focused tests for rendering, state separation, safe links and session isolation.
6. Run preview/browser QA and report remaining gaps before any release decision.


## 11. Sources tab — implementation-ready presentation contract

This section constrains the Sources tab to the fields exposed by the authenticated `v_research_project_evidence` view. A read-only live inspection on 2026-12-06 confirmed the current definition, options, and role grants; recheck before implementation because the schema can change. No new query, schema object, provider call, or data exposure is authorized.

### 11.1 Source record construction

The live view currently exposes `id`, `project_id`, `claim`, `evidence_type`, `verification_status`, `confidence_score`, `verified_at`, `created_at`, `source_id`, `source_name`, `source_type`, `source_url`, `publisher`, `published_at`, `retrieved_at`, and `reliability_level`. The Sources and Evidence UI may consume the following relevant fields:

| Field | UI use | Null / malformed handling |
|---|---|---|
| `source_id` | Stable foreign-key identity from `research_sources` when non-null | Prefer exact ID for grouping; null IDs do not establish shared identity |
| `source_name` | Primary source label | Use “Source name not recorded”; do not infer from URL |
| `source_type` | Stored source classification | Show only the stored value; unknown/null remains “Source type not recorded” |
| `source_url` | Optional external destination and source identity | Missing/unsafe URL is plain text, never clickable |
| `publisher` | Publisher/authoring organization label | “Publisher not recorded” |
| `published_at` | Source publication timestamp, when recorded | “Publication date not recorded”; do not substitute retrieval or record-created time |
| `retrieved_at` | Retrieval timestamp and freshness context | “Retrieval time not recorded”; never substitute `created_at` |
| `verified_at` | Claim verification timestamp, when recorded | Keep claim-level; do not imply that it is the source retrieval time |
| `claim` | Claim(s) linked to this source through evidence rows | Show only returned claims; do not paraphrase or generate |
| `verification_status` | Claim-level verification state | Keep on each claim; never promote the whole source to verified |
| `evidence_type`, `reliability_level`, `confidence_score` | Claim/evidence context | Keep separate; do not derive one from another |
| `created_at` | Evidence-record creation time, if needed in an evidence detail | Label as record-created time, not source retrieval time |
| `id`, `project_id` | Row identity and project scoping | Internal keys; do not display as user-facing source metadata |

Build the screen from the selected project's returned evidence rows only. A source-list entry is a presentation grouping over those rows, not a claim that a separate canonical source entity exists in the database.

### 11.2 Grouping and counts

- Group evidence rows only by exact, non-null `source_id`, the foreign-key identity exposed by the live authenticated view. Rows sharing that exact ID form one source entry.
- A null `source_id` never establishes shared identity: render each such evidence row as its own source entry, even if URL, name, or publisher happen to match.
- Do not merge or split non-null source IDs based on URL, hostname, source name, publisher, title similarity, redirects, or guessed aliases. Treat those fields as descriptive metadata, not the canonical grouping key.
- Rows with no usable URL remain visible under their source entry as “Source URL unavailable”; do not discard them or merge unrelated rows.
- Label totals as “Sources represented in loaded evidence” and “Claims linked in loaded evidence”. Never label these as global project source totals or complete coverage.
- A source entry's linked-claim count is the number of loaded evidence rows actually associated with that entry; it is not the number of independently validated claims.

### 11.3 Retrieval and publisher semantics

- Display `retrieved_at` in a consistent locale format and retain the underlying timezone-aware instant; if timezone metadata is absent, do not invent a timezone.
- If multiple evidence rows grouped to one source have different retrieval times, show the latest recorded retrieval time as “Latest retrieval among linked records” and allow each claim/evidence detail to retain its own timestamp.
- Publisher is a stored attribution field, not proof of domain ownership, authorship, endorsement, or authenticity.
- An official project website may be described as “project website” only when that classification is supported by the stored source type or an authorized review; do not infer official status from a URL or source label alone.

### 11.4 Safe external-link rules

- Only render a clickable source URL after parsing and validating an absolute `https:` or `http:` URL with a non-empty hostname.
- Reject `javascript:`, `data:`, `file:`, protocol-relative, relative, malformed, and credential-bearing URLs. Do not repair malformed values into links.
- Render validated links with `target="_blank"` and `rel="noopener noreferrer"`; provide an accessible name that identifies the source.
- Do not fetch a URL merely to render the Sources screen. A stored retrieval timestamp is historical metadata, not proof that the destination is currently reachable.

### 11.5 Selected-source detail and states

The detail panel may show only: source name, publisher, validated URL (if any), retrieval metadata, and the claims represented by the associated loaded evidence rows. Each linked claim retains its own verification status and confidence/reliability fields when present. The panel must state that source presence does not establish the truth of every linked claim.

- **No evidence rows:** “No evidence records are linked to this project yet.” Do not show an invented zero-source catalogue total.
- **Evidence exists, source metadata missing:** retain the claim and show source metadata as unavailable.
- **No linked claims after filtering:** show “No claims linked in the loaded evidence set.”
- **Unsafe URL:** show the stored source label and “Link unavailable” without exposing a clickable destination.
- **Partial retrieval metadata:** state “Retrieval time not recorded”; do not substitute record creation time.
- **Contradictory claims:** show each linked claim and its own status; do not select a winner or aggregate to a source-level verdict.

### 11.6 Required synthetic fixtures before UI implementation

Add fixture-only tests for: two claims sharing an exact source identity; same hostname with different paths; same URL with different publisher labels; missing URL; missing source name; missing publisher; missing retrieval time; malformed URL; unsafe URL schemes; credential-bearing URL; multiple retrieval timestamps; and conflicting verification states across claims. Fixtures must be visibly synthetic and must never be inserted into production data.

**Acceptance gate:** Sources UI implementation remains blocked until the desktop and mobile Figma states are corrected and visually inspected, this mapping is checked against the current authenticated view definition, and the owner explicitly approves the design. This contract does not authorize database changes or provider activation.
\n\n## 12. Live authenticated view verification (read-only, 2026-12-06)\n\nThe live `public.v_research_project_evidence` definition was inspected without changing the database. It selects the evidence row ID, project ID, claim, evidence type, verification status, confidence score, `verified_at`, `created_at`, and the linked source ID, name, type, URL, publisher, publication timestamp, retrieval timestamp, and reliability level from a `LEFT JOIN` between `evidence` and `research_sources` on `source_id`. The view options are `security_invoker=true` and `security_barrier=true`. The inspected privileges report `SELECT` available to `authenticated` and unavailable to `anon`.\n\nThis confirms that the Source contract's original fields are present and adds `source_id`, `source_type`, `published_at`, and `verified_at` to the mapping. The contract now uses exact non-null `source_id` for grouping; null source IDs remain separate entries. This was a read-only inspection only: no grants, policies, views, tables, functions, rows, provider settings, or secrets were changed or read.\n