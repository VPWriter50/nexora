# Project Intelligence — Live Supabase Read-Only Audit

Audit date: 2026-12-05
Project: `NEXORA` (`vbsfwjrezueougnjbtfe`)
Environment: connected production project, read-only SQL inspection
Scope: the four authenticated research views and the base tables they reference
Result: views are present and have the expected invoker-security posture; the authenticated catalogue path is available at the grants/policy layer. This is not a full application-level two-account or browser authorization test.

## 1. View inventory and security posture

All four views exist in `public`, are owned by `postgres`, and have both `security_invoker=true` and `security_barrier=true`:

| View | Purpose | Rows at audit |
|---|---|---:|
| `v_research_project_catalog` | Project identity, classification, ecosystem relationships and evidence counts | 363 |
| `v_research_project_evidence` | Claim/evidence records joined to source metadata | 572 |
| `v_research_project_funding` | Funding rounds and investor relationship JSON | 4 |
| `v_research_project_founders` | Project-founder relationships and founder details | 2 |

Each view grants `SELECT` to `authenticated`. No `anon` grant was present on these four views. The `postgres` owner has its normal owner privileges.

The view definitions are compatible with the dossier's existing authenticated read model. No new view or schema field is needed for the first design slice.

## 2. Base-table security

The views reference these ten public tables:

- `projects`
- `project_ecosystems`
- `ecosystems`
- `evidence`
- `research_sources`
- `funding_rounds`
- `funding_investors`
- `investors`
- `project_founders`
- `founders`

All ten have RLS enabled. Each has an explicit `SELECT` grant to `authenticated`; only `ecosystems` also has an `anon` SELECT grant. All ten have authenticated SELECT policies with `USING (true)`, consistent with a shared signed-in research catalogue rather than user-private rows.

Important interpretation:
- The four dossier views are not anonymous endpoints: their own grants are authenticated-only.
- `security_invoker=true` means base-table privileges and RLS are evaluated for the calling role.
- The current authenticated policies intentionally allow signed-in users to read the shared catalogue. They do not provide per-user row isolation for catalogue records.
- This is not evidence that watchlists, private notes, company workspaces or other user-owned data are isolated. Those need a separate owner-scope audit before their actions are connected.

## 3. Actual view field contract observed

### Project catalogue
`id`, `name`, `slug`, `description`, `website_url`, `whitepaper_url`, `twitter_url`, `discord_url`, `github_url`, `logo_url`, `sector`, `sub_sector`, `project_stage`, `status`, `headquarters`, `founded_year`, `risk_level`, `confidence_level`, `is_featured`, `discovered_at`, `updated_at`, `ecosystems`, `evidence_count`, `verified_evidence_count`, `unverified_evidence_count`.

### Evidence
`id`, `project_id`, `claim`, `evidence_type`, `verification_status`, `confidence_score`, `verified_at`, `created_at`, `source_id`, `source_name`, `source_type`, `source_url`, `publisher`, `published_at`, `retrieved_at`, `reliability_level`.

### Funding
`id`, `project_id`, `round_name`, `amount_usd`, `announced_date`, `valuation_usd`, `lead_investor`, `status`, `created_at`, `investors` (JSON array with investor id, name, type and website URL).

### Founders
`project_id`, `founder_id`, `name`, `role`, `biography`, `linkedin_url`, `twitter_url`, `previous_projects`.

## 4. Evidence quality snapshot

| Check | Result |
|---|---:|
| Evidence rows | 572 |
| Verification status = verified | 21 |
| Verification status = unverified | 551 |
| NULL verification status | 0 |
| Source URL present | 572 |
| Retrieved timestamp present | 572 |
| Confidence score present | 51 |
| Confidence score missing | 521 |

All 4 funding records had an amount value present at audit time. Both founder records had a role value present.

These are point-in-time counts from the connected database, not a coverage or quality guarantee. In particular:
- 551 unverified rows must not be styled or described as verified.
- Confidence is missing on 521/572 evidence rows; the UI must omit the score or show `Not assessed`, never default it to zero.
- Source URL and retrieved timestamp are present on all rows in this snapshot, but the UI must still validate each URL before rendering an external link.
- `verified_evidence_count` is derived from status = verified. The view's `unverified_evidence_count` uses SQL `verification_status <> 'verified'`; if NULL statuses are introduced later, SQL three-valued logic will exclude them from that count. The UI should compute/display status distributions from the evidence rows returned, not infer the total from that summary column.
- Presence of a source record or URL does not independently establish the truth of its claim.

### Confidence-scale inconsistency — implementation blocker

A follow-up read-only query found the stored confidence values use two apparent conventions:

| Stored value | Records |
|---:|---:|
| 0.00 | 5 |
| 0.45 | 1 |
| 0.70 | 2 |
| 0.80 | 1 |
| 0.85 | 6 |
| 0.90 | 5 |
| 0.95 | 13 |
| 0.99 | 5 |
| 97.00 | 1 |
| 98.00 | 1 |
| 99.00 | 11 |

The current frontend renderer calculates `Math.round(Number(item.confidence_score)*100)+"%"` for every non-null value. That would render values 97–99 as 9700–9900%. The 0–1 values appear to be fractional proportions, while 97–99 appear to be percentage points. The database does not currently provide a scale/unit field, so this is an inferred interpretation and must not be treated as a permanent schema contract.

**Required before displaying confidence in the dossier:**
- Do not show the raw value with a percent sign.
- Do not modify stored production values as part of a UI fix.
- Prefer a future normalized field with an explicit unit/scale and migration plan.
- Until normalization is approved, either show `Confidence recorded: 97` with no unit, or suppress confidence display and label it `Scale not normalized`.
- Add unit tests for fractional, percentage-point, null, non-finite and out-of-range values before any formatter is used.
- Keep verification status independent of confidence.

## 5. Dossier implementation decisions

1. Use the four existing views as the only dossier data source.
2. Filter evidence, funding and founder rows by the selected project's UUID.
3. Keep verification status and confidence as separate fields.
4. Render status counts from the actual evidence records returned.
5. Label 551 unverified rows as unverified; do not promote them based on source type or URL presence.
6. For missing confidence, show `Not assessed` (or omit the field if the design is cleaner).
7. Keep source publisher, source URL and retrieved timestamp together on each evidence card.
8. Validate external URLs as HTTP(S), reject credentials and unsafe schemes, and use `rel="noopener noreferrer"` for new tabs.
9. Show empty funding/team states honestly; do not imply complete histories.
10. Keep watchlist and private-note controls disconnected until their existing owner-scoped tables, policies and actions are audited separately.

## 6. Limitations and next gates

This was a read-only SQL inspection using the connected database role. It did not:
- simulate an actual browser JWT as `anon` and `authenticated`;
- test two distinct signed-in users;
- test frontend session switching or stale async response handling;
- verify deployed Cloudflare headers, CSP, or runtime network behavior;
- change any schema, grant, policy, row, function, trigger, feed, secret or deployment.

The next implementation gate is therefore not a database migration. It is a frontend contract/test tranche after the Figma visual sign-off: verify the current project-modal data loader against the confirmed view fields, add safe URL and status-rendering tests, and keep private actions gated until their own RLS/ownership audit is complete.

## 7. Private note and watchlist ownership audit

The two user-owned tables used by the existing frontend were also inspected read-only:

| Table | RLS | Authenticated grants | Ownership policy |
|---|---|---|---|
| `research_notes` | Enabled | SELECT, INSERT, UPDATE, DELETE | Own-row SELECT/DELETE; INSERT check requires `auth.uid() = user_id`; UPDATE has both USING and WITH CHECK |
| `user_watchlist_items` | Enabled | SELECT, INSERT, UPDATE, DELETE | Own-row SELECT/DELETE; INSERT check requires `auth.uid() = user_id`; UPDATE has both USING and WITH CHECK |

Neither table has an `anon` grant. Both use `auth.uid() = user_id` predicates for their authenticated policies.

Frontend cross-check:
- Note creation sets `user_id` from the current signed-in user.
- Note updates and deletes additionally filter by both note ID and current user ID.
- Watchlist reads, upserts and deletes are scoped to the current user ID.
- Note loading does not add an explicit `.eq("user_id", ...)` filter, but its database SELECT policy still limits returned rows to the caller's own records.
- Session-generation checks exist around note saves/deletes and watchlist mutations to avoid applying stale results after account changes.

This is a positive policy/code review result, not a completed two-account browser test. Do not weaken the RLS policies or rely only on client-side user ID filters; the database policy remains the security boundary.

## 8. Supabase platform note

Supabase's October 30, 2026 Data API exposure change distinguishes SQL grants from RLS: grants determine whether a role can reach an object; RLS determines which rows can be seen. This audit checked both layers for the four views and their referenced base tables. No grant changes were made. See the official [Supabase changelog notice](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically).
