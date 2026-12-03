# Live Column, Constraint and RLS Compatibility Audit — 3 December 2026

**Status:** read-only production catalog inspection, compared with the current branch frontend and Edge Function source. No production changes.

## 1. Executive result

The inspected frontend uses existing columns correctly in most reads and write payloads, but there are hard compatibility failures and access-control blockers.

- **Confirmed missing requested column:** `ingestion_records.verification_evidence_url`. The operations page selects it and writes it when reviewing candidate records, but it is absent from the live table.
- **Confirmed missing relations:** `market_sentiment_snapshots`, `watchlists`, `alert_rules`, `alert_notifications`, `funding_programmes`, and `funding_opportunity_rounds`.
- **Confirmed missing function:** `public.nexora_my_roles()`, required by the research, portfolio and ingestion pages.
- **RLS is the immediate write/read gate:** the only policies on the reviewed live tables are four anonymous SELECT policies for `tokens`, `ecosystems`, `token_market_snapshots`, and `ecosystem_metrics_snapshots`. The other inspected tables have no policies. With RLS enabled, those tables deny client row access even though broad table grants exist.
- **No blanket migration should be generated yet.** First decide whether to repair the frontend dependency, create the missing feature schema, or defer those screens; then design least-privilege grants and RLS around the intended audience.

## 2. Column-by-column frontend compatibility

### 2.1 Public dashboard — `web/index.html`

| Query | Requested columns | Live schema result |
|---|---|---|
| `tokens` | `id,name,symbol,blockchain,coingecko_id` | All exist |
| `ecosystems` | `id,name,chain_id,token_symbol,gecko_id` | All exist |
| `token_market_snapshots` | `token_id,price_usd,market_cap_usd,volume_24h_usd,price_change_24h_percent,observed_at` | All exist |
| `ecosystem_metrics_snapshots` | `ecosystem_id,metric_name,metric_value,metric_unit,observed_at` | All exist |
| `projects` | `id,name,sector,project_stage,status,risk_level,confidence_level` | All exist; no anon SELECT policy |
| `market_sentiment_snapshots` | `sentiment_index,classification,observed_at,attribution` | Relation absent |

The four current public-data tables have anonymous SELECT policies with predicate `true`. They also have broad table-level privileges, including write and TRUNCATE privileges, for anon/authenticated; RLS policies currently block those mutations. The security migration must remove the unnecessary privileges, not rely on the current RLS policy set as a substitute for grants.

The dashboard's `projects` query is structurally column-compatible but not currently accessible to anon under RLS. Do not solve this by granting unrestricted public SELECT on the full projects table.

### 2.2 Research desk — `web/research.html`

All inspected field names exist on the live relations.

| Relation | Read fields | Write payload / update fields | Schema compatibility |
|---|---|---|---|
| `projects` | `id,name` | — | Match |
| `research_sources` | `id,source_name,source_url,publisher,reliability_level,retrieved_at` | `source_name,source_url,publisher,source_type,reliability_level` | Match |
| `evidence` | `id,claim,verification_status,evidence_type,project_id,created_at` | `project_id,source_id,claim,evidence_type,analyst_notes,verification_status` | Match |
| `research_reports` | `id,title,summary,publication_status,research_type` | `project_id,title,slug,summary,content,research_type,analyst_name,publication_status`; later updates `publication_status` | Match |
| `campaigns` | `id,campaign_name,campaign_type,status,confidence_level,project_id,participation_url` | `project_id,campaign_name,campaign_type,description,participation_url,eligibility_details,reward_details,start_date,end_date,status,confidence_level`; later updates `confidence_level` | Match |

Important constraints affecting these forms:
- `research_sources.source_url` is UNIQUE.
- `research_reports.slug` is NOT NULL and UNIQUE.
- `campaigns.project_id` is NOT NULL and references `projects(id)`.
- `evidence.source_id` is NOT NULL and references `research_sources(id)`.
- `evidence.project_id` is nullable and cascades on project deletion.

All these relations currently have no RLS policies. The browser role check is not an authorization boundary; database policy or narrow server-side authorization is required.

### 2.3 Portfolio — `web/portfolio.html`

All inspected field names and form payload fields exist.

| Relation | Read fields | Write payload |
|---|---|---|
| `projects` | `id,name,slug,sector,project_stage,status,confidence_level` | `name,slug,description,website_url,whitepaper_url,sector,sub_sector,project_stage,headquarters,status,risk_level,confidence_level` |
| `tokens` | `id,name,symbol,blockchain` | No direct write in this page |
| `funding_rounds` | `id,project_id,round_name,amount_usd,announced_date,valuation_usd,lead_investor,status` | `project_id,round_name,amount_usd,valuation_usd,announced_date,lead_investor,status,notes` |
| `investors` | `id,name,investor_type,website_url,description` | `name,investor_type,website_url,linkedin_url,twitter_url,description` |
| `token_unlocks` | `id,token_id,unlock_date,unlock_amount,percentage_of_total_supply,allocation_category,verification_status` | `token_id,unlock_date,unlock_amount,percentage_of_total_supply,allocation_category,recipient,notes,verification_status` |

Important constraints:
- `projects.slug` is UNIQUE (nullable in the live schema); the form supplies it.
- `funding_rounds.project_id` is NOT NULL and references projects.
- `investors.name` is UNIQUE.
- `token_unlocks.token_id` and `unlock_date` are NOT NULL; token id references tokens.
- `token_unlocks.percentage_of_total_supply` is constrained to 0–100 when present.

These tables have no RLS policies in the live project, so the current browser writes are denied despite broad grants. The page also calls the absent `nexora_my_roles()` before showing its desk.

### 2.4 Ingestion operations — `web/ingestion.html`

| Relation | Read fields | Write fields | Live schema result |
|---|---|---|---|
| `data_providers` | `id,name,slug,is_active,access_type,api_documentation_url,notes` | No browser write | Match |
| `ingestion_runs` | `id,provider_id,run_type,status,started_at,completed_at,records_discovered,records_processed,records_failed,error_details` | No browser write | Match |
| `ingestion_records` | `id,run_id,provider_id,external_record_id,record_type,source_url,raw_payload,normalized_payload,processing_status,processing_notes,verification_evidence_url,collected_at,processed_at` | `processing_status,processing_notes,verification_evidence_url,processed_at` | **Mismatch:** `verification_evidence_url` is absent |
| `projects` | `id,name,slug,website_url` | — | Match |
| `tokens` | `id,project_id,name,symbol,contract_address` | — | Match |
| `funding_programmes` | publication, review, terms, evidence and display-rights fields | INSERT and UPDATE programme/review fields | **Relation absent** |
| `funding_opportunity_rounds` | round, URL, deadline, status, verification and publication fields | INSERT and UPDATE round/review fields | **Relation absent** |

The absent `verification_evidence_url` is a direct source/schema mismatch, not an RLS issue. The page cannot successfully persist its required evidence URL until either the schema is intentionally extended or the frontend is changed to use an existing approved field/model. Do not add a column blindly; inspect the intended migration and data model first.

The funding programme tables are feature dependencies, not existing production relations. Do not grant or policy-enable them until their reviewed schema exists.

### 2.5 Personal workspace — `web/watchlists.html`

The live project has no `watchlists`, `alert_rules`, or `alert_notifications` relations. All workspace reads and writes therefore fail at relation resolution. This is not fixable with grants or policies alone; the proposed schema must be reviewed, created in staging, and tested with two distinct Auth users first.

## 3. Live Edge Function schema compatibility

The two deployed version-4 collectors use server-side `service_role`; their current database operations are compatible with the inspected live column and constraint definitions:

### `sync-defillama-chains`
- Reads `data_providers.id` by `slug`; both columns exist and `slug` is UNIQUE.
- Inserts `ingestion_runs`; the deployed payload fields are present in the live table.
- Upserts `ecosystems` on `name`; `name` is UNIQUE.
- Inserts `ecosystem_metrics_snapshots`; the deployed payload fields exist and its ecosystem/provider foreign keys are present.
- Updates `ingestion_runs` by id; the referenced fields exist.

### `sync-coingecko-markets`
- Reads `data_providers.id` by `slug`; UNIQUE constraint exists.
- Inserts `ingestion_runs`; deployed payload fields exist.
- Reads and upserts `tokens` using `coingecko_id`; that column is UNIQUE.
- Inserts `token_market_snapshots`; the deployed payload fields and token/provider references exist.
- Updates `ingestion_runs`; fields exist.

These checks establish column and conflict-target compatibility for the inspected deployed operations; they do not prove scheduler health, data correctness, provider terms compliance, or end-to-end runtime success.

### Repository-only `ingest-public-intelligence`

This function is not deployed. Two additional schema blockers are confirmed:
- It upserts `ingestion_records` with conflict target `(run_id,provider_id,record_type,external_record_id)`, but the live table has no UNIQUE constraint or unique index on that target.
- It upserts `market_sentiment_snapshots`, a relation absent from production.

Do not deploy this collector until those schema decisions, source rights, authorization, and publication controls have been reviewed and tested.

## 4. Live RLS policy and privilege findings

For the reviewed relations, the only live policies are:

| Table | Role | Command | Predicate |
|---|---|---|---|
| `tokens` | anon | SELECT | true |
| `ecosystems` | anon | SELECT | true |
| `token_market_snapshots` | anon | SELECT | true |
| `ecosystem_metrics_snapshots` | anon | SELECT | true |

No policy was returned for the other reviewed tables, including projects, research, campaign, funding, provider and ingestion tables. With RLS enabled, absence of a policy means no row access through those roles.

The earlier live privilege inventory found anon and authenticated granted all seven table-level privileges (SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER) across the 23 public tables. These grants are substantially broader than the actual policy-authorized application behavior. In particular, TRUNCATE is not governed by row-level policies. The migration must remove unnecessary table privileges while preserving server-side service-role writes and the two deployed collectors.

## 5. Constraint and schema facts relevant to remediation

The catalog inspection confirmed:
- `ecosystems.name`, `data_providers.name`, `data_providers.slug`, `tokens.coingecko_id`, `projects.slug`, `research_sources.source_url`, `research_reports.slug`, and `investors.name` are unique.
- Core FK relationships exist for campaigns→projects, evidence→projects/research_sources, funding_rounds→projects, tokens→projects, market snapshots→tokens/providers, ecosystem metrics→ecosystems/providers, token unlocks→tokens/research_sources, and ingestion records/runs→providers/runs.
- Evidence confidence and token-unlock percentage checks are present.
- The deployed collectors' UPSERT conflict targets correspond to actual live unique constraints.
- The repository-only collector's ingestion-record conflict target does not.

## 6. Recommended compatibility dispositions

| Dependency | Disposition before SQL |
|---|---|
| Four public dashboard datasets | Keep read-only public access narrowly scoped; remove anon mutation privileges and raw-payload exposure |
| Public dashboard `projects` query | Defer/remove query or implement explicit published-project read model; do not expose all project rows |
| Sentiment query/table | Defer or design as a separate feature migration and publication model |
| Research/portfolio pages | Keep disabled until role registry, role RPC and real Auth policy tests exist |
| `ingestion_records.verification_evidence_url` | Resolve by approved schema change or frontend redesign; not an ACL-only fix |
| Workspace tables | Defer until schema, owner constraints, RLS and cross-user tests are complete |
| Funding programme tables | Defer until schema, evidence/terms/display-rights controls and publication view are complete |
| Deployed collector functions | Preserve service-role backend path; reconcile deployed source drift before any deployment |
| Repository-only collector | Do not deploy; add/review required unique key and sentiment model first |

## 7. Scope and limitations

- This is a catalog/source compatibility audit, not a browser-based integration test.
- No live application session or real Auth user was available for cross-user testing.
- The inspected frontend files are the current branch versions; production Cloudflare Pages may not serve this branch.
- Deployed Edge Function source was inspected separately and differs from repository source as recorded in the companion dependency audit.
- The query checked live column names and selected constraints for the relations used by the reviewed pages; it did not exhaustively validate every semantic enum/value or external provider contract.
- No production DDL, DML, grants, RLS, function, secret, schedule or deployment changes were made.
