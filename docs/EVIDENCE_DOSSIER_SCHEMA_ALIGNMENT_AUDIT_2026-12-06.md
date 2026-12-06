# Evidence-to-Dossier Schema Alignment Audit — 2026-12-06

## Scope and safety

Read-only inspection of the live Supabase project `vbsfwjrezueougnjbtfe` on 2026-12-06. Inspected PostgreSQL catalog metadata, relation definitions, primary/foreign keys, RLS flags and policies, role table grants, and relevant view definitions.

No application data rows were exported. No secrets or key values were read. No DDL, DML, migration, policy, grant, function, Edge Function, provider, or deployment changes were made.

## Executive finding

NEXORA already has stable relational entities for projects, founders, funding rounds, ecosystems, organizations, research sources, and evidence. The evidence-to-dossier mapping contract can reference those existing UUID identifiers. Do not create duplicate entity records merely to support the mapping contract.

However, the current production schema is not a persistence implementation of that contract. It has no general evidence-to-entity mapping table, and the current evidence record is project-scoped with one source metadata reference. It cannot yet persist the contract's full set of entity targets, relationship types, mapping review states, or supporting source-record references.

**Recommendation:** keep the mapping normalizer as a pure validation boundary. Design a future persistence migration only after the relationship model, source-record identity, review permissions, and data rights are settled. Do not apply a migration as part of this audit.

## 1. Verified entity model

| Contract target | Existing relation | Stable identifier | Existing relationship path |
|---|---|---|---|
| project | `public.projects` | `projects.id` UUID PK | Direct target |
| organization | `public.organizations` | `organizations.id` UUID PK | Workspace organization; no direct project-to-organization FK was found |
| founder | `public.founders` | `founders.id` UUID PK | `project_founders(project_id, founder_id)` |
| funding_round | `public.funding_rounds` | `funding_rounds.id` UUID PK | `funding_rounds.project_id -> projects.id` |
| ecosystem | `public.ecosystems` | `ecosystems.id` UUID PK | `project_ecosystems(project_id, ecosystem_id)` |

Additional existing relations:
- `investors` has UUID primary key `id`; `funding_investors` joins investors to funding rounds.
- `research_sources` has UUID primary key `id`.
- `evidence` has UUID primary key `id`, nullable `project_id`, required `source_id`, and foreign keys to `projects.id` and `research_sources.id`.
- `organizations` is a separate workspace/legal-profile model with creator and membership relationships. It is not the same entity type as a crypto project.

The existing join tables use composite primary keys, preventing duplicate project-founder, project-ecosystem, and funding-round-investor pairs.

## 2. Evidence and source schema fit

### Current `evidence` columns

`id`, `project_id`, `source_id`, `claim`, `evidence_type`, `verification_status`, `confidence_score`, `analyst_notes`, `verified_at`, `created_at`.

Constraints observed:
- UUID primary key.
- `project_id` references `projects(id)`, with ON DELETE CASCADE.
- `source_id` references `research_sources(id)`.
- `confidence_score` is nullable and constrained to 0–100.

### Current `research_sources` columns

`id`, `source_name`, `source_type`, `source_url`, `publisher`, `published_at`, `retrieved_at`, `reliability_level`, `created_at`.

### Fit against the normalized evidence contract

| Contract field/concept | Current storage | Assessment |
|---|---|---|
| Claim text | `evidence.claim` | Present |
| Verification status | `evidence.verification_status` | Present as text; no enum/check constraint observed in the inspected constraints |
| Confidence | `evidence.confidence_score` | Present, but DB scale is 0–100 while the normalizer uses 0–1; conversion must be explicit |
| Source identity | `evidence.source_id -> research_sources.id` | Present as source metadata identity |
| Source URI / publisher | `research_sources.source_url`, `publisher` | Present |
| Published / retrieved timestamps | `research_sources.published_at`, `retrieved_at` | Present |
| Source record ID distinct from source metadata ID | Not found | Missing |
| Locator (page, section, timestamp, JSON pointer, etc.) | Not found | Missing |
| Captured excerpt / quotation | Not found | Missing |
| Attribution text / licence / rights status | Not found | Missing |
| Independent source-trust assessment | `research_sources.reliability_level` | Partial; distinct normalized trust vocabulary and review provenance not demonstrated |
| Reviewer identity and review timestamp | Only `verified_at`; no reviewer ID on evidence | Missing for auditable reviewer attribution |
| General entity target + relationship + mapping status | Only nullable `evidence.project_id` | Missing |

The existing `evidence` table should not be overloaded with polymorphic target IDs or mapping-review fields. Its current foreign keys are intentionally project/source-specific. The contract's source-record reference must not be silently equated with `research_sources.id`: that row describes a source/publisher endpoint, not necessarily a particular document, filing, announcement, or captured record.

## 3. Existing dossier views

All five relevant research views inspected have both `security_invoker=true` and `security_barrier=true`:

- `v_research_project_catalog`
- `v_research_project_evidence`
- `v_research_project_founders`
- `v_research_project_funding`
- `v_research_project_metrics`

The first four are granted SELECT to `authenticated`; no anon SELECT grant was found for these views. Their underlying source tables have RLS enabled and authenticated SELECT policies. The views therefore use caller privileges and underlying RLS rather than silently relying on the view owner's privileges.

Observed view joins:
- Project catalog joins project-to-ecosystem and aggregates evidence counts.
- Evidence view joins `evidence.source_id` to `research_sources.id`.
- Founder view joins `project_founders` to `founders`.
- Funding view joins funding rounds through `funding_investors` to `investors`.

The catalog view's evidence counts distinguish verified from non-verified records, but they do not prove source independence, source reliability, rights clearance, or entity-mapping approval.

## 4. RLS and grants observations

### Research catalogue

- `projects`, `founders`, `project_founders`, `funding_rounds`, `funding_investors`, `evidence`, `research_sources`, and `project_ecosystems` have RLS enabled.
- Their inspected policies grant authenticated SELECT with `USING (true)`; this is a shared research-catalogue read model, not per-organization row isolation.
- No anon SELECT grant was found for these research tables, except the separately public `ecosystems` table.
- `ecosystems` has RLS enabled, anon/authenticated SELECT grants, and explicit read policies for both roles.

### Organization workspace

- `organizations`, `organization_profiles`, and `organization_memberships` have RLS enabled.
- Organization membership reads are scoped to the current user's own membership.
- Organization and profile member access is checked against creator/membership and active owner/admin roles.
- Public profile access is gated by `organization_profiles.publicly_visible = true`; both the organizations and profiles tables have anon SELECT grants and corresponding RLS policies.
- `v_public_organization_profiles` is `security_invoker=true` and has anon/authenticated SELECT grants; its definition filters to publicly visible profiles.

The organization model is therefore not a suitable shortcut for crypto project identity. Any future project-to-organization link needs an explicit, reviewed semantic definition and must not weaken the workspace's membership policies.

## 5. Contract-to-schema alignment

The normalizer's target types are compatible with existing stable IDs for all five targets. The relationship vocabulary is broader than the current relational schema:

- Directly represented: project–founder, project–ecosystem, project–funding round, funding round–investor.
- Not directly represented: evidence–founder, evidence–funding round, evidence–ecosystem, evidence–organization, and general cross-entity relationships such as `mentions`, `backed_by`, `issued_by`, or `related_to`.
- A mapping's `approved/rejected` state is not the same as evidence `verified/disputed` state, source trust, or confidence. These dimensions must remain separate.
- The mapping contract's `supporting_source_record_ids` needs a stable source-record table/identity before it can be enforced against persisted rows. Current `research_sources.id` is not enough to represent multiple records from the same publisher/source.

## 6. Recommended future design (proposal only)

Before writing a migration:

1. Define a source-record identity model distinct from source-provider metadata. It should support multiple documents/records per source, canonical URI, retrieval/published timestamps, locator, rights/attribution metadata, and immutable provenance.
2. Define a typed evidence-to-entity mapping relation using existing entity UUIDs, with target type + target UUID validation, relationship type, mapping method, mapping status, reviewer ID, and reviewed timestamp.
3. Enforce that supporting source-record references belong to the evidence item being mapped.
4. Decide whether a mapping can target multiple entity types and whether each relationship type has allowed source/target type combinations.
5. Keep claim verification, source trust, confidence, rights status, and mapping review status as separate fields and workflows.
6. Preserve conservative defaults: proposed mapping, unverified claim, unassessed source trust, unknown rights; no automatic fuzzy entity matching.
7. Design RLS and grants from the actual editorial/reviewer role model. Do not reuse broad authenticated SELECT as a substitute for write/review authorization.
8. Test signed-out, authenticated non-member, organization member, reviewer, and privileged service contexts. Never expose service-role credentials in a browser.
9. Verify provider-specific licence, attribution, caching, storage, display, commercial-use, redistribution, and AI-processing rights before any evidence record is published.

## 7. Explicitly not done

- No database schema or data changes.
- No new mapping table or migration.
- No RLS, grants, policies, views, functions, or triggers changed.
- No API/provider endpoint called; no secrets read.
- No frontend wiring, deployment, PR merge, or provider activation.

## Audit conclusion

**Schema alignment: partial and promising.** Existing UUID entity identities and join paths are reusable. Evidence/source storage is not yet rich enough for the normalized evidence model, and there is no persisted general-purpose mapping relation. The safe next step is a design-level source-record + mapping schema specification, followed by an isolated migration proposal and tests—not a production write.
