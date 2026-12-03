# NEXORA target client privilege matrix — draft

**Status:** Draft, based on live audit dated 2026-12-03  
**Branch:** `security/remediation-public-data-boundary`  
**Production impact:** None. This is a policy design only.

## 1. Role model

| Principal | Intended access |
|---|---|
| `anon` | Read approved public read-model endpoints only. No writes, truncation, trigger creation or foreign-key management. |
| `authenticated` (ordinary user) | Same public read model plus CRUD on explicitly user-owned workspace rows only. No direct research-table access. |
| Analyst | Authenticated staff identity with analyst role in the private database role registry; only narrow staff operations. |
| Reviewer | Authenticated staff identity with reviewer role; read research queue and make approved editorial decisions only. |
| Admin | Authenticated staff identity with admin role; audited role administration and exceptional privileged operations. |
| `service_role` | Server-side ingestion/automation only; never browser-exposed. Retain only required operational privileges. |
| `postgres` / `supabase_admin` | Database administration and migration owners; not application identities. |

**Critical:** Analyst/reviewer/admin are application authorization identities, not separate built-in Postgres roles. Since they all connect through the shared `authenticated` role, staff access must be enforced inside narrowly scoped RPCs or a trusted backend. Do not grant broad base-table privileges to all authenticated users.

## 2. Current public policy surface and proposed target

The live database currently permits anonymous SELECT by RLS policy on exactly four tables. They are the only public datasets to preserve initially while the new read model is developed.

| Current table | Current anon policy | Draft public fields | Exclude from public read model |
|---|---|---|---|
| `ecosystems` | SELECT true | id, name, description, website_url, native_token, category, created_at, chain_id, gecko_id, token_symbol | No sensitive field identified yet; verify source attribution and field semantics |
| `ecosystem_metrics_snapshots` | SELECT true | id, ecosystem_id, metric_name, metric_value, metric_unit, observed_at, created_at | provider_id until provider display policy is approved; raw_payload |
| `tokens` | SELECT true | id, project_id, name, symbol, blockchain, contract_address, total_supply, circulating_supply, tokenomics_url, listing_status, created_at, coingecko_id, asset_platform_id, platforms, max_supply, official_reported_circulating_supply, adjusted_circulating_supply, adjusted_supply_status, supply_observed_at | supply_methodology; confirm project association and whether all token rows should remain public |
| `token_market_snapshots` | SELECT true | id, token_id, price_usd, market_cap_usd, volume_24h_usd, price_change_24h_percent, circulating_supply, total_supply, max_supply, observed_at, created_at | provider_id until approved; raw_payload |

This is a proposed allowlist, not an approval to expose every listed value. Review provider terms, source attribution, row validity and the product's public display requirements before creating views.

## 3. Public additions — not yet approved

The existing `research-access.sql` proposes public access for the following additional directory tables. They must remain non-public until their content, exact fields, row-publication predicates and display rights are reviewed:

| Table | Candidate public surface | Hold / required decision |
|---|---|---|
| `projects` | approved project directory | verify confidence and publication semantics; decide whether risk/confidence scores are internal |
| `project_ecosystems` | link between published project and ecosystem | require eligible parent project |
| `founders` | name, role, public professional links, prior public projects | review biography content and sourcing before any release |
| `project_founders` | link between published project and founder | require eligible parent project and approved founder |
| `investors` | name/type/public links | review descriptions; expose only if referenced by an eligible public round or separately verified directory |
| `funding_rounds` | approved round, amount, dates, valuation, lead investor, status | keep notes private; require eligible parent project and source verification |
| `funding_investors` | link between approved funding round and investor | require eligible parent round and investor |
| `data_providers` | reviewed public provider catalogue | keep notes private; require terms, attribution, rate-limit and display-rights review |
| `campaigns` | approved campaign details | keep eligibility_details private; require verified status and active-date/terms checks |
| `research_reports` | approved report title, slug, summary, type and publication metadata | full content requires publication, copyright/licence and editorial approval; analyst_name remains internal |
| `token_unlocks` | verified unlock facts | recipient and notes private pending review; require verified token and source |
| `tokens` | already in current public surface | see existing four-table matrix above |

No extra public SELECT policy should be added merely because a proposed SQL file lists a table.

## 4. Private-by-default tables

The following tables should remain private to staff/service operations until a separate public-use case and field-level review is approved:

| Table | Reason |
|---|---|
| `evidence` | analyst notes, claims, verification workflow and source links |
| `research_sources` | internal source registry and reliability assessments |
| `ingestion_runs` | operational state, error details and metadata |
| `ingestion_records` | raw/normalized payloads, processing notes and candidate status |
| `narratives` | internal scores, metadata and classification state |
| `project_updates` | content and source verification not yet classified |
| `project_metrics_snapshots` | metadata and source details not yet classified |
| `project_narratives` | classification_notes and relevance scores require review |

These tables currently have RLS enabled but no policies. Preserve the default-deny row behavior while removing unnecessary client grants.

## 5. Client privilege target

| Object type | anon | authenticated ordinary user | staff via RPC | service_role |
|---|---|---|---|---|
| Approved public views/read model | SELECT only | SELECT only | SELECT | operational access only if needed |
| Public source tables | no direct privileges in views-only model; otherwise only explicit allowlisted column SELECT | same | no broad direct grants | required backend access |
| Private research tables | none | none | only through individually authorized operations | required ingestion/automation access |
| User workspace tables | none | own rows only after sign-in | no implicit cross-user access | delivery/maintenance as needed |
| Role registry | none | none | read-only role check inside trusted function; no direct table access | controlled server/admin path |
| Role assignment audit | none | none | admin-only audited operation | server maintenance |
| Functions/RPCs | only explicitly public-safe functions | only explicitly user-safe functions | narrow functions with internal role checks | trusted server operations |

The final decision between a column-limited base-table API and a views-only API must be made before migration authoring. See `PUBLIC-DATA-BOUNDARY-DESIGN.md` for the security-invoker caveat.

## 6. Immediate ACL correction requirements

The live audit found table-level grants to `anon` and `authenticated` for all seven privileges on all 23 public tables. The migration design must:

1. Revoke client INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES and TRIGGER on every research table unless a documented feature requires a narrower permission.
2. Revoke client table-level SELECT and replace it with explicit public read-model permissions.
3. Keep user-owned workspace CRUD separate and row-scoped.
4. Preserve only required service-role ingestion access.
5. Review both `postgres` and `supabase_admin` default privileges so newly created public objects do not automatically regain broad client permissions.
6. Reconcile the `rls_auto_enable()` advisor warning without disabling the active `ensure_rls` event trigger.
7. Test every privilege using anon, ordinary authenticated, analyst, reviewer, admin and service_role identities in an Auth-enabled isolated environment.

## 7. Publication gate definitions to formalize

Before building views, define database-owned and auditable publication states. Existing text values such as `verified`, `corroborated`, `confirmed`, `published` and `unverified` are used in proposed SQL, but the live schema currently has no centralized enum/domain or common publication table. Decide whether to:
- retain constrained text values with CHECK constraints, or
- introduce reference tables/enums with controlled state transitions.

Define whether publication expires or becomes stale, how a reviewer approves it, what evidence is required, and whether parent project status propagates to related rows.

## 8. No production changes

This matrix is a design artifact. No privileges, RLS policies, default ACLs, event triggers, functions, tables or data have been changed. Production changes require a complete migration rehearsal and explicit approval.


## 9. Fresh privilege revalidation addendum — 3 December 2026

A second read-only production audit confirmed the current direct table ACLs and schema-specific default privileges. PostgreSQL 17 exposes an additional table privilege, `MAINTAIN`, which was omitted from the earlier seven-privilege summary.

Current effective grants on all 23 public base tables for each of `anon`, `authenticated` and `service_role` include all eight privileges: SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER and MAINTAIN. The direct ACL entries were granted by `postgres`; no grant options were present. All 23 tables are owned by `postgres`, with RLS enabled and not forced.

The default ACLs in schema `public` for both `postgres` and `supabase_admin` reproduce the same broad eight table privileges for all three application roles on future tables. Both owners also default-grant SELECT/UPDATE/USAGE on future sequences and EXECUTE on future functions to client roles. These defaults must be handled as part of any eventual migration, not left as a follow-up.

**Target clarification:** `MAINTAIN` must be explicitly absent from all browser-facing roles. Neither `anon` nor ordinary `authenticated` should receive TRUNCATE, REFERENCES or TRIGGER. The ordinary authenticated role should not receive direct research-table writes; staff actions must remain behind narrowly scoped, server-validated operations. Keep service-role privileges only where the deployed server-side functions require them and never expose its key in browser code.

The `public` schema grants USAGE to PUBLIC and the application roles, but CREATE is limited to `pg_database_owner`; do not change schema CREATE privileges as part of the table-grant remediation without a separate platform-compatibility reason.

This remains a target design only. No production grants, default ACLs, policies, functions or schema privileges have been changed.
