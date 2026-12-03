# NEXORA live schema and privilege inventory — 2026-12-03

**Project:** NEXORA (`vbsfwjrezueougnjbtfe`)  
**Region:** `ap-south-1`  
**Database:** PostgreSQL 17.12  
**Status:** Read-only audit; no changes made  
**GitHub review branch:** `security/remediation-public-data-boundary`

## Executive summary

The live production database currently has 23 tables in the exposed `public` schema. RLS is enabled on all 23, but only four SELECT policies exist. The client roles `anon` and `authenticated` each have all seven table privileges reported by PostgreSQL on every one of the 23 tables. Those privileges include SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES and TRIGGER.

The absence of RLS policies on 19 tables currently means row access is denied by RLS for those roles, but broad grants remain unnecessary and dangerous. RLS does not replace least-privilege grants; notably, TRUNCATE is not governed by row policies. Four permissive SELECT policies explicitly allow anonymous reads on four tables.

There is no public view layer, no `nexora_private` schema, and no migration history recorded in the database. No explicit per-column ACLs exist; the observed column SELECT privileges are inherited from table-level grants. Default privileges for both `postgres` and `supabase_admin` grant broad rights to client roles on future public objects, so fixing current table ACLs alone would not close the exposure path.

**Do not apply the current proposed security scripts to production.** This inventory should be used to redesign them and then rehearse on a complete isolated environment with real Auth identities.

## 1. Project and object inventory

- Project status: `ACTIVE_HEALTHY`
- PostgreSQL version: `17.12.0.002`
- Public base tables: 23
- RLS enabled: 23/23
- RLS forced: 0/23 (all inspected tables have `relforcerowsecurity = false`)
- Public views/materialized views: 0
- User-created table triggers: 0
- Foreign-key constraints: 29
- Public sequences: 0
- Recorded database migrations: 0
- `nexora_private` schema: does not exist
- Exposed public schema USAGE: true for anon and authenticated
- CREATE on public schema: false for anon and authenticated

All 23 public table names and live columns:

| Table | Columns |
|---|---|
| `campaigns` | id, project_id, campaign_name, campaign_type, description, start_date, end_date, participation_url, reward_details, eligibility_details, status, confidence_level, created_at |
| `data_providers` | id, name, slug, provider_type, website_url, api_documentation_url, access_type, is_active, attribution_required, notes, created_at, updated_at |
| `ecosystem_metrics_snapshots` | id, ecosystem_id, provider_id, metric_name, metric_value, metric_unit, observed_at, raw_payload, created_at |
| `ecosystems` | id, name, description, website_url, native_token, category, created_at, chain_id, gecko_id, token_symbol |
| `evidence` | id, project_id, source_id, claim, evidence_type, verification_status, confidence_score, analyst_notes, verified_at, created_at |
| `founders` | id, name, role, biography, linkedin_url, twitter_url, previous_projects, created_at |
| `funding_investors` | funding_round_id, investor_id |
| `funding_rounds` | id, project_id, round_name, amount_usd, announced_date, valuation_usd, lead_investor, status, notes, created_at |
| `ingestion_records` | id, run_id, provider_id, external_record_id, record_type, source_url, raw_payload, normalized_payload, processing_status, processing_notes, collected_at, processed_at, created_at |
| `ingestion_runs` | id, provider_id, run_type, status, started_at, completed_at, records_discovered, records_processed, records_failed, error_details, metadata, created_at |
| `investors` | id, name, investor_type, website_url, twitter_url, linkedin_url, description, created_at |
| `narratives` | id, name, slug, description, parent_narrative_id, status, strength_score, confidence_score, first_detected_at, last_updated_at, metadata, created_at |
| `project_ecosystems` | project_id, ecosystem_id |
| `project_founders` | project_id, founder_id |
| `project_metrics_snapshots` | id, project_id, token_id, provider_id, metric_name, metric_value, metric_unit, observed_at, source_url, metadata, created_at |
| `project_narratives` | project_id, narrative_id, relevance_score, classification_notes, classified_at |
| `project_updates` | id, project_id, update_type, title, description, source_id, occurred_at, recorded_at |
| `projects` | id, name, slug, description, website_url, whitepaper_url, twitter_url, discord_url, github_url, logo_url, sector, sub_sector, project_stage, status, headquarters, founded_year, risk_level, confidence_level, is_featured, discovered_at, created_at, updated_at |
| `research_reports` | id, project_id, title, slug, summary, content, research_type, analyst_name, publication_status, published_at, created_at |
| `research_sources` | id, source_name, source_type, source_url, publisher, published_at, retrieved_at, reliability_level, created_at |
| `token_market_snapshots` | id, token_id, provider_id, price_usd, market_cap_usd, volume_24h_usd, price_change_24h_percent, circulating_supply, total_supply, max_supply, observed_at, raw_payload, created_at |
| `token_unlocks` | id, token_id, unlock_date, unlock_amount, percentage_of_total_supply, allocation_category, recipient, verification_status, source_id, notes, created_at |
| `tokens` | id, project_id, name, symbol, blockchain, contract_address, total_supply, circulating_supply, tokenomics_url, listing_status, created_at, coingecko_id, asset_platform_id, platforms, max_supply, official_reported_circulating_supply, adjusted_circulating_supply, adjusted_supply_status, supply_methodology, supply_observed_at |

## 2. Current RLS policies

Exactly four policies were found:

| Table | Policy | Role | Command | Predicate |
|---|---|---|---|---|
| `ecosystems` | Public can read ecosystems | anon | SELECT | true |
| `ecosystem_metrics_snapshots` | Public can read ecosystem metrics | anon | SELECT | true |
| `tokens` | Public can read tokens | anon | SELECT | true |
| `token_market_snapshots` | Public can read token market snapshots | anon | SELECT | true |

The other 19 tables have RLS enabled but no policies. The current security advisor reports 19 `rls_enabled_no_policy` informational findings. The absence of a policy blocks row access for the API roles; it does not remove their table grants.

No policy currently grants authenticated staff access. The proposed `research-access.sql` has not been applied.

## 3. Effective table grants

The live effective table-privilege check returned true for every public table for each of `anon` and `authenticated` for SELECT, INSERT, UPDATE and DELETE. The role-table-grant inventory also showed all seven privileges below on all 23 tables for both roles:

- SELECT
- INSERT
- UPDATE
- DELETE
- TRUNCATE
- REFERENCES
- TRIGGER

`service_role` also has all seven on all 23 tables, as expected for a trusted backend role that bypasses RLS. Do not expose its key or credentials to browsers.

Important interpretation:
- For the four tables with anon SELECT policies, anonymous reads are currently allowed.
- For the 19 tables with no policies, RLS currently denies row operations through the Data API despite broad SQL grants.
- TRUNCATE is not protected by RLS and should not be granted to client roles.
- REFERENCES and TRIGGER are not needed by browser clients.
- This is a grant-risk finding, not evidence that an unauthenticated browser can issue arbitrary SQL or that all DML operations currently succeed through PostgREST.

## 4. Column-level privileges

The audit found **zero columns with explicit per-column ACLs** (`pg_attribute.attacl` is null for every live public table column).

The earlier `has_column_privilege(..., 'SELECT')` checks returned true for flagged columns because table-level SELECT grants imply column SELECT. They do not represent separate column-level grants. Therefore, none of the flagged columns is protected by a column ACL.

The live flagged fields include:

- `campaigns.eligibility_details`
- `data_providers.notes`
- `ecosystem_metrics_snapshots.raw_payload`
- `evidence.analyst_notes`
- `founders.biography`
- `funding_rounds.notes`
- `ingestion_records.raw_payload`, `processing_notes`
- `ingestion_runs.error_details`, `metadata`
- `investors.description`
- `narratives.metadata`
- `project_metrics_snapshots.metadata`
- `project_narratives.classification_notes`
- `research_reports.content`, `analyst_name`
- `token_market_snapshots.raw_payload`
- `token_unlocks.recipient`, `notes`
- `tokens.supply_methodology`
- Plus internal scoring/classification fields such as project confidence/risk levels.

Do not inspect or publish the contents of these fields as part of an automated permission change. Their public/private classification needs owner review.

## 5. Default privileges — future-object exposure

The live default ACL inventory shows both object creators `postgres` and `supabase_admin` have broad default privileges in schema `public`.

For future tables, defaults grant `anon`, `authenticated` and `service_role`:
- DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE.

For future sequences, defaults grant those roles:
- SELECT, UPDATE, USAGE.

For future functions, defaults grant those roles:
- EXECUTE.

This is a high-priority design issue. A new public table or function created under either owner may automatically receive client permissions unless default privileges are changed. Review both owners' defaults, not only `postgres`. Preserve the expected service-role backend access while removing unnecessary client defaults. Confirm Supabase-managed object creation workflows before changing `supabase_admin` defaults.

## 6. Public functions and event triggers

Only one function was found in the `public` schema:

- `public.rls_auto_enable()`
- Returns `event_trigger`
- Owner: `postgres`
- SECURITY DEFINER: true
- Fixed search_path: `pg_catalog`
- EXECUTE privilege effective for `anon` and `authenticated`: true

It is attached to the enabled event trigger `ensure_rls` (`ddl_command_end`) for `CREATE TABLE`, `CREATE TABLE AS` and `SELECT INTO`. The function attempts to enable RLS on newly created public tables and logs failures. Other Supabase-managed event triggers were also present and enabled.

The current Supabase security advisor reports:
- `anon_security_definer_function_executable` warning for `public.rls_auto_enable()`.
- `authenticated_security_definer_function_executable` warning for the same function.
- 19 RLS-enabled/no-policy informational findings.

Do not casually drop or disable `ensure_rls` or its function: it is part of the database's RLS safety mechanism. Review whether EXECUTE can be revoked from API roles without disrupting event-trigger execution, and test this on an isolated copy before changing production. The function is an event-trigger function, not an ordinary application RPC; verify the actual API exposure behavior before assuming it is callable as a normal RPC.

## 7. Role attributes

- `anon`: cannot login, no superuser, no BYPASSRLS.
- `authenticated`: cannot login, no superuser, no BYPASSRLS.
- `service_role`: cannot login, BYPASSRLS true.
- `postgres`: login role, BYPASSRLS true, can create roles and databases.
- `supabase_admin`: superuser, can login.
- `authenticator`: login role, no BYPASSRLS.

The normal Supabase model expects service-role credentials to remain server-side only.

## 8. Migration and application status

- Supabase migration history returned no recorded migrations.
- No `nexora_private` schema exists in production.
- No public views or user-created table triggers exist.
- The proposed GitHub SQL files remain review-only; this audit did not apply them.
- No database, RLS, grants, functions, secrets, Edge Functions or application deployment were changed.

## 9. Remediation priority derived from live evidence

1. **P0 — Default ACLs:** design a safe, owner-aware default-privilege correction for both `postgres` and `supabase_admin`, including future tables, sequences and functions.
2. **P0 — Existing client table grants:** design a least-privilege matrix for all 23 tables; remove client TRUNCATE/TRIGGER/REFERENCES and inappropriate DML. Do not execute until public API consumers are mapped.
3. **P0 — Sensitive base-table fields:** no explicit column ACLs exist; keep internal notes, raw payloads, analyst notes, private recipient data and internal scoring out of the public read model.
4. **P1 — Public views:** create explicit `security_invoker` views only after field classification and test their RLS behavior.
5. **P1 — Staff access:** create the private role registry and narrow role-checked operations. Do not use the shared `authenticated` role as a staff-only permission boundary.
6. **P1 — Event trigger function:** resolve the advisor warning without breaking `ensure_rls`; test event-trigger behavior after any ACL change.
7. **P1 — Migration baseline:** establish a reviewed migration-history baseline and drift-management plan before future schema changes.

## 10. Safety and limitations

This was a read-only catalog and metadata audit against the live Supabase project. No customer content or secret values were selected. No production writes or DDL were run.

This audit does not prove actual PostgREST request outcomes for every role, inspect all Auth configuration, validate the frontend's current queries, or test with real authenticated users. The database currently has no migration records, and the prior local restore had no Auth identities; role-isolation acceptance tests still require an Auth-enabled isolated environment.

Supabase references consulted:
- [Views and security_invoker](https://supabase.com/docs/guides/database/views)
- [Securing your data](https://supabase.com/docs/guides/database/secure-data)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)


## 10. Fresh read-only privilege revalidation — 3 December 2026

A second read-only catalog audit was run against the live project after the local event-trigger rehearsal. The database returned audit timestamp `2026-12-03T08:31:28.030686+00:00`. No DDL, DML, grants, policy changes, function changes or deployments were performed.

### 10.1 Effective table privileges — PostgreSQL 17 correction

The fresh audit confirms that each of `anon`, `authenticated` and `service_role` has effective privileges on **all 23 of 23 public base tables** for:

- SELECT
- INSERT
- UPDATE
- DELETE
- TRUNCATE
- REFERENCES
- TRIGGER
- MAINTAIN

The previous seven-privilege summary omitted PostgreSQL 17's `MAINTAIN` privilege. A separate `has_table_privilege(..., 'MAINTAIN')` check returned 23/23 for each of the three roles. The explicit table ACL catalog also showed `MAINTAIN` grants on all 23 tables for all three roles. No grant option was found on these direct ACL entries.

All 23 tables are owned by `postgres`. All 23 have RLS enabled and none has FORCE ROW LEVEL SECURITY.

### 10.2 Direct table ACL source

The table ACL expansion shows direct grants to `anon`, `authenticated` and `service_role` with `postgres` as grantor across all 23 public tables. These are actual object ACL entries, not merely role-membership-derived privileges.

### 10.3 Public schema privileges

The `public` schema grants USAGE to PUBLIC and the three application roles. CREATE is held by `pg_database_owner`; the application roles do not have CREATE on the schema. This is not the source of the table-level overgrant.

### 10.4 Default privileges — fresh confirmation

Schema-specific default ACLs in `public` were confirmed for both object creators `postgres` and `supabase_admin`:

- Future tables: both owners default-grant all eight privileges listed above to `anon`, `authenticated` and `service_role`.
- Future sequences: both owners default-grant SELECT, UPDATE and USAGE to those three roles.
- Future functions: both owners default-grant EXECUTE to those three roles and `postgres`.

No grant option was present in these default ACL entries. The fresh query did not find global default ACL entries; the broad entries are explicitly schema-scoped to `public`.

### 10.5 Role attributes and memberships

- `anon` and `authenticated`: neither superuser nor BYPASSRLS.
- `service_role`: BYPASSRLS is true; it is not a superuser.
- `postgres`: BYPASSRLS, CREATEROLE and CREATEDB are true; it owns all 23 public tables.
- `supabase_admin`: superuser.
- The `authenticator` role has SET membership in `anon`, `authenticated` and `service_role` with inheritance disabled, consistent with switching to the JWT-selected API role. The application roles do not inherit each other's privileges.

### 10.6 Current RLS policy coverage reconfirmed

Exactly four public policies remain, each a permissive SELECT policy to `anon` with predicate `true`:

- `ecosystems`
- `ecosystem_metrics_snapshots`
- `tokens`
- `token_market_snapshots`

The remaining 19 public tables have RLS enabled but no policies. This blocks row access for `anon` and ordinary `authenticated` sessions under RLS, but it does not make their unnecessary table grants safe. In particular, TRUNCATE is not governed by row policies; MAINTAIN, REFERENCES and TRIGGER are also not appropriate browser-client privileges.

### 10.7 Remediation design implications

1. Treat the current client ACLs as overbroad even where RLS presently denies row access.
2. Do not revoke or change grants yet. First map exact browser, authenticated-user, staff and server-side operations to the intended access model.
3. The four existing anonymous read paths should be preserved deliberately, with explicit field-level/publication review; the other 19 tables should remain private by default.
4. Review and correct defaults for both `postgres` and `supabase_admin`; changing only existing table ACLs would allow future public objects to inherit the same overbroad access.
5. Preserve `service_role` only for trusted server-side operations. Its BYPASSRLS attribute makes browser exposure unacceptable.
6. Rehearse any eventual ACL/default-ACL migration on the disposable local database first. The local rehearsal does not provide hosted Auth/PostgREST verification.
7. No production changes are authorized or implied by this inventory.
