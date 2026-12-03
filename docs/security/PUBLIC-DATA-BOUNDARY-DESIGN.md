# NEXORA public/private data boundary — design decision record

**Status:** Draft design; not approved for production  
**Branch:** `security/remediation-public-data-boundary`  
**Base:** `build/nexora-production-foundation` at `7101e8eab569e24c7df6112c190d64eaa5742c1c`  
**Production impact:** None. No Supabase SQL, deployment, permissions, or data were changed.

## 1. Decision

Do not try to secure mixed public and staff data by adding row-level policies alone. RLS filters rows, not columns. The proposed `research-access.sql` grants broad table-level SELECT to both `anon` and `authenticated`; its public policies then allow authenticated users to see published rows as well as staff-only rows. A staff role predicate on one policy does not cancel a separate permissive public policy.

The target architecture is:

1. **Private source tables:** canonical records, analyst notes, raw provider payloads, evidence, moderation/review history and unpublished material. Not directly exposed to the Supabase Data API.
2. **Public read model:** explicit allowlisted columns and publication filters, exposed through a small set of `security_invoker` views in the exposed `public` schema. Do not use `SELECT *`.
3. **Staff access:** a separate, authenticated and role-checked path to private records. Do not grant all-column base-table SELECT to the general `authenticated` role while permissive public policies remain on those same tables. Prefer private-schema objects and narrowly scoped RPCs/API operations with explicit `auth.uid()` and role checks; any SECURITY DEFINER function requires a separate security review, fixed search_path, strict caller authorization, and minimal EXECUTE grants.
4. **Ingestion:** service-role-only writes; raw payloads and ingestion candidate records stay private. Public snapshots are derived only after review and have a separate allowlist.
5. **Fail closed:** a table is not public until its schema, intended audience, licensing/display rights and exact public columns are reviewed.

## 2. Current script interaction — blocking issue

`research-access.sql` creates public SELECT policies and grants table-level SELECT to `anon, authenticated` on projects, founders, investors, funding rounds, tokens, providers, campaigns, reports and unlocks. It also grants staff table-level SELECT to `authenticated` on several overlapping tables. PostgreSQL permissive policies combine with OR semantics. Consequently, an authenticated user can use the public policy on a published row; the staff-only policy does not make the row private.

A column-restricted grant alone is not a complete fix for staff access: the same Postgres role `authenticated` is used by ordinary signed-in users and staff. Giving it all-column base-table SELECT for staff also gives ordinary authenticated users those columns on any rows visible through public policies. The separation must be architectural, not just another RLS policy.

The existing `security-hardening.sql` and `research-access.sql` must therefore be revised and tested as one design. Do not run the current versions in sequence on production.

## 3. Field classification from the preserved schema inventory

Classification below is a proposed default. The populated values in flagged columns have not been text-reviewed. A field marked **conditional** must not be published until a human checks its actual contents and rights.

| Table | Public candidate fields | Private / excluded fields | Decision |
|---|---|---|---|
| `projects` | id, name, slug, description, website/whitepaper/social URLs, logo, sector/sub-sector, stage, status, headquarters, founded_year, is_featured, discovered_at, created_at, updated_at | internal confidence/risk scoring unless explicitly approved | Publish verified/corroborated/confirmed records only; confidence may be used as an internal filter but must not accidentally become public |
| `founders` | name, role, public professional links, previous public projects | biography until reviewed | **Conditional**: biography is populated and flagged; confirm it is public, sourced and appropriate |
| `project_founders` | project_id, founder_id | none identified | Publish only when parent project is eligible |
| `investors` | name, type, website/social links | description until reviewed | **Conditional**: description is populated and flagged |
| `funding_rounds` | project_id, round, amount, announced date, valuation, lead investor, status | notes | Publish only for eligible parent projects; notes stay private |
| `funding_investors` | funding_round_id, investor_id | none identified | Publish only through eligible funding round |
| `tokens` | project_id, token name/symbol, chain, contract, supply fields, listing status, provider IDs/platform metadata, supply observation time | supply_methodology | Publish reviewed market facts; methodology remains private until separately approved |
| `data_providers` | name, slug, provider type, website/docs URLs, access type, active flag, attribution requirement, timestamps | notes | Provider notes stay private; do not imply commercial/display rights from catalogue status |
| `campaigns` | campaign identity, project, type, description, dates, URL, reward details, status | eligibility_details; confidence is an internal publication gate | Publish only approved campaigns; inspect reward details and links before public display |
| `research_reports` | title, slug, summary, type, publication status/date | full content until publication workflow and rights are verified; analyst_name | Publish only approved content with explicit licensing/ownership and editorial approval |
| `token_unlocks` | token, date, amount, percentage, allocation category, verification status, source id | recipient, notes | Recipient and notes remain private until reviewed; verified rows only |
| `market_sentiment_snapshots` | sentiment_index, classification, observed_at, source_url, attribution, collected_at | raw_payload | Public snapshot only; never expose raw_payload |
| `ecosystems`, `ecosystem_metrics_snapshots`, `token_market_snapshots` | Existing public dataset requires separate exact-column review | unknown until full inventory is inspected | Keep current access unchanged in this design; do not broaden it |
| `research_sources`, `evidence`, `ingestion_runs`, `ingestion_records` | none by default | all source/evidence/queue/processing fields | Private staff/service surface |
| `project_metrics_snapshots`, `project_updates`, `narratives`, `project_narratives` | not yet classified | not yet classified | Defer until exact columns and content are reviewed |

## 4. Eight flagged column grants from the preserved local audit

These columns had anonymous table/column SELECT and several contain data. They must be explicitly denied to the anonymous/public surface and reviewed for signed-in exposure:

- `campaigns.eligibility_details` — 0 populated in the snapshot; keep private by default.
- `data_providers.notes` — 4 populated; private.
- `founders.biography` — 2 populated; conditional, do not publish until reviewed.
- `funding_rounds.notes` — 4 populated; private.
- `investors.description` — 12 populated; conditional, do not publish until reviewed.
- `research_reports.content` — 0 populated in the snapshot; still private until report publication/content workflow is designed.
- `token_unlocks.recipient` — 2 populated; private pending review.
- `tokens.supply_methodology` — 1 populated; private pending review.

The local snapshot is not a complete live Supabase restore. Re-query live grants and all column-level ACLs before producing final executable migration SQL.

## 5. Publication rules

- Project-linked data must inherit the publication eligibility of its parent project.
- Investor rows should not be globally visible merely because the current policy says `USING (true)`; expose only investors referenced by an eligible published funding round, unless a separate verified investor directory is approved.
- Token rows should not be globally visible merely because the current policy says `USING (true)`; require an approved project/token publication state.
- Provider catalogue entries should be public only after a provider-specific terms, attribution, rate-limit and display-rights review. Do not publish reviewer identity, evidence excerpts or internal notes.
- Funding programmes/rounds should be exposed through allowlisted views. Internal terms-review notes, display-rights notes, reviewer identities, evidence excerpts and review events remain private.
- Published reports require content ownership/licence review, not only `publication_status='published'`.
- Public sentiment rows must not expose `raw_payload`; provider attribution must be visible.
- Unpublished, rejected, unverified and stale records must fail closed.

## 6. Required implementation stages

1. Inventory all live public tables, columns, table ACLs, column ACLs, views, view options/definitions, RLS policies, functions and default privileges. Include the four existing public datasets and all proposed tables.
2. Approve field-level classification and the content/rights review for the conditional fields above.
3. Redesign staff access so general authenticated users cannot inherit staff-wide base-table access.
4. Build explicit public views with `security_invoker = true` (PostgreSQL 15+) and only approved columns. Ensure predicates and joins do not require accidentally exposing internal columns through direct base-table grants.
5. Keep base tables inaccessible to `anon` and ordinary `authenticated` users. Give the public API access only to the views.
6. Add separate private staff RPCs/API operations and prove every operation checks the current caller's `auth.uid()` and role. Review every SECURITY DEFINER function independently.
7. Test anon, ordinary authenticated, analyst, reviewer, admin and service_role in a real Supabase Auth-enabled isolated environment. Test direct table access, view access, joins, filters, RPCs, updates, deletes and attempts to infer private fields.
8. Rehearse the complete ordered migration set on a fresh isolated restore. Verify existing app workflows and ingestion before considering production.

## 7. Acceptance criteria

- Anonymous callers can query only approved public views and approved columns.
- Ordinary authenticated users receive no staff-only data or staff write capability.
- Analyst/reviewer/admin access is explicitly role-checked and cannot be obtained through user-editable metadata.
- No public view exposes raw provider payloads, analyst notes, reviewer identities, evidence/review history, unpublished report content or private recipient details.
- Public project-linked records cannot outlive or bypass their parent's publication status.
- No new SECURITY DEFINER function is callable by PUBLIC/anon unless explicitly required and reviewed.
- All tests run with real Auth identities and distinct role assignments; a local database with empty Auth tables is insufficient.

## 8. Scope boundary

This is a design record, not executable migration approval. No production SQL has been applied. The companion SQL file is deliberately a non-executable guard until the missing schema, ACL, content and staff-access decisions are resolved.
