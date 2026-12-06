# NEXORA Source Record + Evidence Mapping Schema Specification

**Date:** 2026-12-06  
**Status:** Design proposal only — not a migration  
**Target:** existing Supabase/PostgreSQL project, after owner review and isolated validation  
**Prerequisites:** `EVIDENCE_TO_DOSSIER_MAPPING_CONTRACT_2026-12-06.md` and `EVIDENCE_DOSSIER_SCHEMA_ALIGNMENT_AUDIT_2026-12-06.md`

> This document specifies a proposed additive data model. It has not been applied to Supabase. No SQL migration is included for execution. Production schema, RLS, grants, data, functions, secrets, providers, and deployments remain unchanged.

## 1. Design decisions

1. Reuse existing `research_sources`, `evidence`, and dossier entity records. Do not duplicate projects, organizations, founders, funding rounds, ecosystems, or source-provider records.
2. Distinguish a **source** (publisher/provider identity) from a **source record** (a particular filing, announcement, article, dataset release, governance proposal, or other source object).
3. Preserve the legacy `evidence` table and its current project/source foreign keys. Add normalized source-record links beside it; do not overload `evidence.source_id` or add a polymorphic entity ID to `evidence`.
4. Use explicit typed foreign keys for dossier mapping targets. Do not use an unchecked `target_type + target_uuid` pair: PostgreSQL cannot enforce a normal FK across several unrelated target tables.
5. Keep claim verification, source trust, confidence, rights, and mapping review as independent dimensions.
6. All new records default to non-public, unreviewed, and rights-unknown. Public display is a separate release decision and is not implied by a mapping approval.
7. No fuzzy matching, entity creation, source fetching, or automatic approval is part of persistence.

## 2. Existing relations to reuse

| Existing relation | Reuse |
|---|---|
| `public.research_sources` | Publisher/provider/source identity; existing UUID `id` |
| `public.evidence` | Existing factual claim/evidence record; existing UUID `id` |
| `public.projects` | Project target; UUID `id` |
| `public.organizations` | Organization target; UUID `id` |
| `public.founders` | Founder target; UUID `id` |
| `public.funding_rounds` | Funding-round target; UUID `id` |
| `public.ecosystems` | Ecosystem target; UUID `id` |
| `public.investors` | Investor target; UUID `id` |
| `auth.users` | Reviewer/creator identity only where a user-level audit actor is appropriate |

The current `research_sources` record is not a source-record row. One publisher can issue many source records, and a single source record may support several evidence claims.

## 3. Proposed additive tables

### 3.1 `public.research_source_records`

One row per identifiable source object or version. This table is a provenance catalogue, not a content archive.

| Column | Proposed type | Required | Purpose / rule |
|---|---|---:|---|
| `id` | uuid | yes | PK; NEXORA internal stable source-record ID |
| `source_id` | uuid | yes | FK to `research_sources.id` |
| `external_record_id` | text | no | Publisher's stable ID, if supplied; never fabricate |
| `canonical_uri` | text | yes | Exact HTTP(S) source-record URI; canonicalization must be deterministic and documented |
| `record_type` | text | yes | Controlled vocabulary, e.g. filing, announcement, article, dataset_release, governance_proposal, report, API_observation |
| `title` | text | no | Short metadata title; not copied full text |
| `publisher_record_version` | text | no | Explicit source version/revision/edition |
| `published_at` | timestamptz | no | Publisher timestamp, not ingestion time |
| `retrieved_at` | timestamptz | yes | When NEXORA retrieved/observed the record |
| `observed_at` | timestamptz | no | When the fact/observation applies, if distinct |
| `content_fingerprint` | text | no | Optional digest of captured bytes; algorithm prefix required; never a substitute for provenance |
| `metadata` | jsonb | no | Strictly allowlisted non-secret metadata only; no raw payloads by default |
| `created_at` | timestamptz | yes | Database creation time |

**Constraints and indexes**
- PK on `id`; FK `source_id -> research_sources(id)`.
- Require `canonical_uri` to parse as HTTP(S) in the ingestion/validation boundary; do not rely on a simplistic SQL regex as the only URI validator.
- Unique `(source_id, external_record_id)` when `external_record_id` is non-null.
- Unique `(source_id, canonical_uri, publisher_record_version)` only when `publisher_record_version` is non-null. This prevents duplicate explicit publisher versions while allowing multiple retrieval observations for an unversioned/mutable URI; each observation retains its own internal ID and `retrieved_at` timestamp. Do not use `NULLS NOT DISTINCT` here, because that would collapse legitimate unversioned observations.
- Index `source_id`, `published_at`, `retrieved_at`, and `record_type` for expected catalogue queries.
- Do not store full article bodies, abstracts, PDFs, or raw provider payloads in `metadata`.

### 3.2 `public.evidence_source_records`

Many-to-many link between an existing evidence claim and the source records explicitly attached to it. This is the canonical home for claim-specific locators and source-specific rights context.

| Column | Proposed type | Required | Purpose / rule |
|---|---|---:|---|
| `id` | uuid | yes | PK |
| `evidence_id` | uuid | yes | FK to `evidence.id` |
| `source_record_id` | uuid | yes | FK to `research_source_records.id` |
| `locator` | text | no | Page, section, timestamp, JSON pointer, table/row, block height, or other precise locator; max 300 chars |
| `excerpt` | text | no | Optional short excerpt, max 1,000 chars; only store when rights permit retention |
| `attribution_text` | text | no | Required when the licence/permission requires attribution; render adjacent to displayed data as required |
| `licence_id` | text | no | Stable internal identifier for reviewed licence/permission record; not a free-form assertion of permission |
| `rights_status` | text | yes | `unknown`, `review_required`, `allowed`, `restricted`; default `unknown` |
| `rights_reviewed_at` | timestamptz | no | Rights review time |
| `rights_reviewer_id` | uuid | no | FK to `auth.users.id` if the review is user-attributed |
| `created_at` | timestamptz | yes | Creation time |

**Constraints and indexes**
- FK `evidence_id -> evidence.id`; FK `source_record_id -> research_source_records.id`.
- Unique `(evidence_id, source_record_id)` for the first version. If a single source record needs multiple locators for the same claim, change the key to include a stable locator key rather than silently inserting duplicates.
- Composite unique key `(evidence_id, source_record_id)` is required as the referenced key for mapping support links.
- Check the rights vocabulary; default `unknown`.
- If `rights_status = allowed`, require a reviewed permission/licence reference and reviewer/time metadata. The exact rule must distinguish public display, commercial use, storage, retention, redistribution, derived analytics, and AI processing; a single generic “allowed” flag is insufficient for release.
- Index `evidence_id`, `source_record_id`, and `rights_status`.
- **Version-one fail-closed rule:** excerpt retention is disabled (`excerpt` must remain NULL) until a separate operation-specific permission model can prove storage, retention, quotation, public display, commercial use, redistribution, derived analytics, and AI-processing rights independently. A generic `rights_status = allowed` plus a licence label is not sufficient to authorize excerpt storage. The isolated PostgreSQL rehearsal asserts this denial. Unknown/restricted rights must never be treated as permission to persist excerpt text.

### 3.3 `public.evidence_dossier_mappings`

One row per explicit relationship between an evidence claim and one existing dossier entity.

| Column | Proposed type | Required | Purpose / rule |
|---|---|---:|---|
| `id` | uuid | yes | PK |
| `evidence_id` | uuid | yes | FK to `evidence.id` |
| `target_project_id` | uuid | conditional | FK to `projects.id` |
| `target_organization_id` | uuid | conditional | FK to `organizations.id` |
| `target_founder_id` | uuid | conditional | FK to `founders.id` |
| `target_funding_round_id` | uuid | conditional | FK to `funding_rounds.id` |
| `target_ecosystem_id` | uuid | conditional | FK to `ecosystems.id` |
| `target_investor_id` | uuid | conditional | FK to `investors.id` |
| `relation_type` | text | yes | Controlled relationship vocabulary |
| `mapping_status` | text | yes | `proposed`, `review_required`, `approved`, `rejected`; default `proposed` |
| `mapping_method` | text | yes | `explicit_identifier`, `manual_review`, `source_record_reference` |
| `mapping_note` | text | no | Review/context note; max 1,500 chars |
| `created_by` | uuid | no | FK to `auth.users.id` for attributable human creation |
| `reviewer_id` | uuid | conditional | FK to `auth.users.id`; required for approved/rejected |
| `reviewed_at` | timestamptz | conditional | Required for approved/rejected |
| `created_at` | timestamptz | yes | Creation time |
| `updated_at` | timestamptz | yes | Last change time |

**Target integrity**
- Exactly one of the six `target_*_id` columns must be non-null.
- Each target column has a real FK to its corresponding entity table. This preserves referential integrity without a polymorphic UUID.
- Add unique partial indexes for `(evidence_id, target_project_id, relation_type)`, and equivalent keys for each other target column, including `target_investor_id`. This prevents duplicate links while allowing other target types.
- Add indexes on `evidence_id`, each target column, `mapping_status`, and `relation_type`.
- No cascade from dossier target deletion should silently erase evidence history. Prefer RESTRICT for target deletion or a separately reviewed archival/deactivation workflow. Evidence deletion behavior must be aligned with the existing `evidence` FK semantics and retention policy.

**Review integrity**
- Status defaults to `proposed`.
- `approved` or `rejected` requires both `reviewer_id` and `reviewed_at`.
- Non-final statuses must not retain a stale reviewer decision. Reopening a reviewed mapping should append an audit event and explicitly clear/currently supersede the prior decision.
- A database constraint can enforce the required reviewer/time pair; role authorization must be enforced separately through RLS and trusted server-side workflow.
- Do not let clients self-assign reviewer identity. The trusted write path derives the actor from the authenticated session.

### 3.4 `public.evidence_mapping_source_records`

Junction linking a mapping to only those source records already attached to that same evidence item.

| Column | Proposed type | Required | Purpose |
|---|---|---:|---|
| `mapping_id` | uuid | yes | FK to `evidence_dossier_mappings.id` |
| `evidence_id` | uuid | yes | Redundant integrity key; must match the mapping's evidence |
| `source_record_id` | uuid | yes | Source record supporting this mapping |

**Constraints**
- Composite PK `(mapping_id, source_record_id)`.
- Composite FK `(mapping_id, evidence_id) -> evidence_dossier_mappings(id, evidence_id)`.
- Composite FK `(evidence_id, source_record_id) -> evidence_source_records(evidence_id, source_record_id)`.
- These composite FKs prevent attaching an unrelated source record to a mapping.
- No duplicate support link.

### 3.5 Optional `public.evidence_mapping_events` (recommended for auditable review)

Append-only history for status changes and reviewer decisions.

| Column | Proposed type | Required | Purpose |
|---|---|---:|---|
| `id` | uuid | yes | PK |
| `mapping_id` | uuid | yes | FK to mapping |
| `actor_id` | uuid | no | Authenticated actor, when applicable |
| `event_type` | text | yes | created, submitted_for_review, approved, rejected, reopened, note_added |
| `from_status` / `to_status` | text | no | State transition |
| `note` | text | no | Concise reason |
| `created_at` | timestamptz | yes | Event time |

Do not make the application event log a substitute for database authorization. The event table should be append-only to ordinary application roles; any trusted write mechanism must be explicitly reviewed. If append-only behavior cannot be guaranteed, do not claim tamper-proof audit history.

## 4. Resolved relationship vocabulary and target matrix

The mapping contract supports six target types, matching existing dossier tables: `project`, `organization`, `founder`, `funding_round`, `ecosystem`, and `investor`. The investor target reuses `public.investors.id`; it does not create or resolve investor identities.

Relationship direction is **from the evidence subject to the selected dossier target**. The matrix below is normative; the normalizer rejects every other relation/target pair.

| Relation | Permitted target types | Direction / meaning |
|---|---|---|
| `about`, `mentions`, `related_to` | All six target types | Evidence subject concerns, names, or is contextually related to target; no stronger fact is asserted |
| `founded_by` | `founder` | Evidence subject was founded by target founder |
| `founder_of` | `project`, `organization` | Evidence subject founder founded target project or organization |
| `backed_by` | `investor`, `organization` | Evidence subject project, organization, or round was backed by target |
| `investor_in` | `project`, `organization`, `funding_round` | Evidence subject investor invested in target |
| `issued_by` | `organization` | Evidence subject instrument, token, security, or announcement was issued by target |
| `raised_in` | `funding_round` | Evidence subject funding claim/event concerns target round |
| `member_of`, `operates_in` | `ecosystem` | Evidence subject project or organization belongs to or operates in target ecosystem |

The target-type matrix does not prove that a relationship exists. A stable target ID and explicit supporting evidence remain required. The current mapping model links evidence to a dossier target; it is not a general graph-edge model. If NEXORA later needs first-class entity-to-entity graph edges, design a separate typed relationship model rather than overloading evidence mappings.

## 5. Confidence, verification, source trust, and rights

The normalizer uses:
- verification: `unverified`, `pending`, `verified`, `disputed`;
- source trust: `unassessed`, `low`, `medium`, `high`;
- confidence: optional numeric 0–1;
- rights: `unknown`, `review_required`, `allowed`, `restricted`.

The legacy `evidence.confidence_score` is 0–100. If legacy data is ever adapted, conversion must be explicit (`normalized_confidence = confidence_score / 100`) and the source scale must be recorded. Never infer that the two values are identical.

Do not derive `verified` from:
- the number of attached sources;
- an approved dossier mapping;
- source reliability/trust;
- a high confidence score;
- an existing provider permission record.

Rights are operation-specific. The provider permission registry must remain authoritative for query, storage, historical retention, public display, commercial use, redistribution, derived analytics, and AI processing. A record's `rights_status=allowed` must not bypass those separate scopes.

## 6. RLS, grants, and trusted write path proposal

Current research tables have broad authenticated read policies (`USING (true)`) and no anon read on most research tables. Existing organization workspace tables have membership-scoped policies. The new evidence model must not accidentally turn research records into organization-private records or expose organization workspace data.

### Read policy proposal

- New source-record, evidence-source, mapping, mapping-support, and event tables: RLS enabled at creation.
- Initial reads: authenticated research/editor roles only, matching the intended internal research catalogue. No anon grants.
- No public read policy on source excerpts, source rights metadata, review notes, reviewer identities, or unapproved mappings.
- Public dossier display, if later approved, should use a narrowly allowlisted `security_invoker=true` view or server endpoint that exposes only approved fields and mappings whose source rights cover the exact public/commercial use.
- Never expose service-role keys or bypass-RLS credentials in browser code.

### Write/review policy proposal

- Ordinary authenticated users: no direct INSERT/UPDATE/DELETE on review tables by default.
- Research contributor role: may create proposed evidence/source links through a trusted workflow, but cannot approve/reject.
- Reviewer role: may approve/reject mappings and verification assessments only if the actor has explicit reviewer permission.
- Admin/owner workspace roles must not automatically become platform-wide research reviewers.
- Use a dedicated platform-level reviewer assignment model; do not infer reviewer privileges from `organization_memberships.role`.
- The trusted write path must derive `auth.uid()`, validate target existence and relationship matrix, verify supporting source records belong to the evidence item, validate review authorization, and write the mapping plus audit event transactionally.
- Avoid SECURITY DEFINER unless unavoidable. If used, narrowly scope ownership, grants, search_path, executable roles, and all input checks; security review required.
- No client-supplied `reviewer_id` may be trusted as proof of authorization.

### RLS test matrix required before release

| Actor | Read proposed mapping | Create proposed mapping | Approve/reject | Read workspace private profile |
|---|---:|---:|---:|---:|
| Anonymous | No | No | No | No (public view only when explicitly visible) |
| Authenticated non-reviewer | Per approved research-read policy | Via trusted contributor path only | No | No, unless active org member |
| Research contributor | Yes, research scope | Yes, proposed only | No | No, unless active org member |
| Platform reviewer | Yes, research scope | Yes, if separately assigned | Yes, with audit event | No, unless active org member |
| Organization owner/admin | Research scope only if separately granted | No implied platform write | No implied platform review | Own active organization scope |
| Service role | Server-only operational access | Server-only | Server-only | Server-only |

Service role access is not a user-facing actor and must never be tested through a browser session.

## 7. Release and rights gate

Before any source record or evidence is publicly displayed, verify separately:
- source identity and canonical URI;
- record identity/version and retrieval timestamp;
- exact licence/contract covering the specific data;
- permission for storage and retention;
- permission for excerpt/quotation storage;
- attribution wording and placement;
- public display and commercial use;
- redistribution and derived analytics;
- AI/ML processing if applicable;
- territory, expiry, revocation, and provider-specific conditions.

Default-deny behavior:
- unknown rights: withhold excerpts and public display;
- review_required: internal review only, subject to the applicable terms;
- restricted: do not use for the restricted operation;
- allowed: only operations explicitly recorded in the underlying permission scope may proceed.

The current CoinGecko Demo, CoinPaprika Free, Etherscan, The Graph, and DefiLlama restrictions recorded in the source-rights workstream remain in force. This schema design does not change any provider decision or clear existing data for publication.

## 8. Migration sequencing (future, not executed)

1. Implemented in the provider-neutral contract: six typed targets including investor, plus a tested relation/target matrix. The SQL schema proposal includes the sixth typed FK; local database constraint rehearsal remains pending.
2. Agree source-record uniqueness/version semantics and metadata allowlist.
3. Agree rights permission schema and retention rules, especially for excerpts.
4. Define platform contributor/reviewer roles and obtain a security review of the RLS/write path.
5. Implement the four core tables in a local isolated PostgreSQL restore only; add the optional append-only event table if its integrity can be guaranteed.
6. Add FK/check/unique/index tests, including composite support-source membership tests and deletion behavior.
7. Test RLS as anon, authenticated non-reviewer, contributor, reviewer, org member, org owner, and service role; verify private workspace isolation.
8. Backfill only when source-record identities and rights can be established. Do not fabricate source records from `research_sources` rows.
9. Build read-only views and browser UX only after permission and access tests pass.
10. Submit a migration proposal for owner review. Production execution requires separate explicit approval.

## 9. Acceptance checklist

- [ ] No duplicate dossier entity tables or identities.
- [ ] Every mapping target has a real FK.
- [ ] Exactly one mapping target type is populated.
- [ ] Relation/target combinations are constrained by an approved matrix.
- [ ] Mapping approval is independent of claim verification and confidence.
- [ ] Source records are distinct from source-provider identities.
- [ ] Evidence-source links retain claim-specific locator and rights context.
- [ ] Mapping support records are constrained to source records attached to that evidence.
- [ ] Unknown rights never imply storage/display/redistribution permission.
- [ ] Reviewer identity is derived from authenticated context and role authorization.
- [ ] RLS is enabled on all new tables; anon has no access by default.
- [ ] Public views expose only explicitly approved, rights-cleared fields.
- [ ] Composite FK, RLS, deletion, audit, and multi-user tests pass locally.
- [ ] No production migration is run before explicit owner approval.

## 9A. Isolated PostgreSQL rehearsal (CI-only; not a migration)

A synthetic PostgreSQL 17 rehearsal is maintained at `supabase/tests/evidence-schema-rehearsal.sql` and runs in a disposable GitHub Actions PostgreSQL service. It creates minimal stand-ins for existing NEXORA entity tables, builds the four proposed additive tables, then rolls back all fixture DDL/data.

The rehearsal checks:
- six typed target foreign keys, exactly-one-target integrity, the full allowed relation/target matrix and representative invalid pairs;
- source-record uniqueness/version semantics and rights metadata constraints;
- the v1 no-excerpt-retention rule;
- reviewer/time requirements for final mapping decisions;
- composite foreign keys preventing a mapping from citing a source record attached to a different evidence claim;
- RLS enabled on all four tables, no anon table grants, no direct authenticated writes, authenticated reads fail-closed without a reviewed role policy, and server-only `service_role` bypass access.

**Limitations:** this is an ephemeral PostgreSQL 17 integration rehearsal with synthetic stand-ins, not a restore of the actual NEXORA backup. It does not validate compatibility against every live table definition, Supabase Auth internals, existing grants/policies, contributor/reviewer role assignments, or organization-membership isolation. Those require the isolated NEXORA restore and a separately approved role model. It is not a production migration and does not authorize one.

## 10. Explicitly not done

- No production SQL migration generated for execution or applied. The CI-only rehearsal SQL is synthetic, transactional, and rolls back; it is not a deployable migration.
- No production Supabase query beyond the preceding read-only schema audit.
- No schema, row, policy, grant, function, trigger, secret, provider, or deployment changes.
- No entity matching, source fetching, data backfill, frontend integration, or publication.
- No PR merge.

## Conclusion

This additive model closes the structural gaps identified by the live schema audit while retaining existing entity IDs and legacy evidence records. The investor target/relation mismatch is resolved in the pure contract and proposed typed schema. Remaining blockers before database implementation are source-record version identity, operation-specific rights representation, and a platform-level reviewer authorization model. Validate the proposed constraints/RLS locally before drafting an executable migration.
