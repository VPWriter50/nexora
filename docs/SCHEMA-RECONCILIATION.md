# Live schema reconciliation

**Status:** read-only inspection of the connected NEXORA Supabase project on 2 December 2026. No database changes were made by this inspection.

## Important distinction

The repository-root `schema.sql` is the original v0.2 starter schema. It is not a current, replayable export of the connected production database. Its names and columns differ materially from the live database. Do not run it against the existing project and do not use it as the schema contract for the current application.

For example, the starter file defines `sources`, `claims`, `market_snapshots`, `protocol_snapshots`, and `reports`; the connected database instead uses `research_sources`, `evidence`, `token_market_snapshots`, `ecosystem_metrics_snapshots`, and `research_reports`. The live `projects`, `funding_rounds`, `campaigns`, `tokens`, and `token_unlocks` columns also differ from the starter definitions.

## Live public tables observed

The connected project currently has 23 public tables:

- `campaigns`
- `data_providers`
- `ecosystem_metrics_snapshots`
- `ecosystems`
- `evidence`
- `founders`
- `funding_investors`
- `funding_rounds`
- `ingestion_records`
- `ingestion_runs`
- `investors`
- `narratives`
- `project_ecosystems`
- `project_founders`
- `project_metrics_snapshots`
- `project_narratives`
- `project_updates`
- `projects`
- `research_reports`
- `research_sources`
- `token_market_snapshots`
- `token_unlocks`
- `tokens`

All 23 were observed with RLS enabled.

## Application contract checks

The current branch's research and portfolio pages use the live database's column names for the forms and queries inspected:

- Projects: `name`, `slug`, `description`, `website_url`, `whitepaper_url`, `sector`, `sub_sector`, `project_stage`, `headquarters`, `status`, `risk_level`, `confidence_level`.
- Funding: `project_id`, `round_name`, `amount_usd`, `valuation_usd`, `announced_date`, `lead_investor`, `status`, `notes`.
- Investors: `name`, `investor_type`, `website_url`, `linkedin_url`, `twitter_url`, `description`.
- Unlocks: `token_id`, `unlock_date`, `unlock_amount`, `percentage_of_total_supply`, `allocation_category`, `recipient`, `notes`, `verification_status`.
- Research sources, evidence, reports and campaigns use the live `research_sources`, `evidence`, `research_reports` and `campaigns` structures.

A read-only check also confirmed that every table referenced by the proposed staff/public policy set exists in the live schema and currently has RLS enabled. This is a table-existence check, not a full rehearsal of the SQL.

A separate read-only status check found three current project rows: one with `confidence_level = medium` and two `unverified`; none currently qualifies for the proposed public `verified` / `corroborated` / `confirmed` project policy. Under the stricter policy, the anonymous project, founder, ecosystem-link and funding views will intentionally remain empty until staff review promotes a record. Authenticated staff roles can still access the internal research set.

## New personal workspace tables

The live database does not yet contain `watchlists` or `alert_rules`. The new page `web/watchlists.html` depends on the proposed `supabase/proposed/user-workspace.sql` migration. It creates owner-scoped records and RLS policies. It must be reviewed and rehearsed after the security-hardening and research-access proposals.

Saved alert rules are configuration only. The feature branch includes an alert evaluator and an in-app notification schema proposal, but neither is live until the migrations and server function are reviewed and deployed.

## Required next validation

1. Export a fresh schema-only backup from the live Supabase project and rehearse all proposed SQL in the local restored database.
2. Check all grants, policies, default privileges, event-trigger behavior and function ownership in the restored environment.
3. Run browser smoke tests and then a separate Cloudflare preview with a test Auth account.
4. Obtain explicit approval before applying any SQL to production or deploying any Edge Function.
