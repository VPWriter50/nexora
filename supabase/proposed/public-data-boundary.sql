-- NEXORA public data boundary (DRAFT / REVIEW ONLY)
-- Target: PostgreSQL 15+ (NEXORA is PostgreSQL 17.12).
-- Prerequisites: security-hardening.sql, research-access.sql,
-- intelligence-ingestion.sql, provider-intelligence.sql and funding-opportunities.sql.
--
-- IMPORTANT:
-- 1. This intentionally removes direct SELECT access from anon AND authenticated
--    on the listed base tables. Staff workflows that currently query those base
--    tables directly will stop working until replaced by separately reviewed,
--    role-checked staff RPCs or a private backend API.
-- 2. The views below expose only explicit allowlisted columns. They use
--    security_invoker so underlying RLS policies remain in force.
-- 3. This is not production-ready until the staff access replacement and the
--    deferred table inventory are completed and tested.
-- 4. No writes, inserts, updates, deletes, sequence grants or service_role
--    privileges are changed here.

begin;

-- Remove broad client SELECT grants from the base tables covered by this
-- allowlist. Revoke is intentionally fail-closed for datasets whose column
-- inventories have not yet been approved.
revoke select on table
  public.projects,
  public.project_ecosystems,
  public.founders,
  public.project_founders,
  public.investors,
  public.funding_rounds,
  public.funding_investors,
  public.tokens,
  public.data_providers,
  public.campaigns,
  public.research_reports,
  public.token_unlocks,
  public.ecosystems,
  public.ecosystem_metrics_snapshots,
  public.token_market_snapshots,
  public.project_metrics_snapshots,
  public.project_updates,
  public.narratives
from anon, authenticated;

-- Explicitly grant only columns that have been reviewed in the preserved
-- schema inventory. Row-level policies from research-access.sql continue
-- to determine which rows are visible.
grant select (
  id, name, slug, description, website_url, whitepaper_url, twitter_url,
  discord_url, github_url, logo_url, sector, sub_sector, project_stage,
  status, headquarters, founded_year, is_featured, discovered_at, created_at,
  updated_at
) on public.projects to anon, authenticated;

grant select (
  id, name, role, biography, linkedin_url, twitter_url, previous_projects,
  created_at
) on public.founders to anon, authenticated;

grant select (project_id, founder_id)
  on public.project_founders to anon, authenticated;

grant select (
  id, name, investor_type, website_url, twitter_url, linkedin_url, description,
  created_at
) on public.investors to anon, authenticated;

grant select (
  id, project_id, round_name, amount_usd, announced_date, valuation_usd,
  lead_investor, status, created_at
) on public.funding_rounds to anon, authenticated;

grant select (funding_round_id, investor_id)
  on public.funding_investors to anon, authenticated;

grant select (
  id, project_id, name, symbol, blockchain, contract_address, total_supply,
  circulating_supply, tokenomics_url, listing_status, created_at, coingecko_id,
  asset_platform_id, platforms, max_supply, official_reported_circulating_supply,
  adjusted_circulating_supply, adjusted_supply_status, supply_observed_at
) on public.tokens to anon, authenticated;

grant select (
  id, name, slug, provider_type, website_url, api_documentation_url,
  access_type, is_active, attribution_required, created_at, updated_at
) on public.data_providers to anon, authenticated;

grant select (
  id, project_id, campaign_name, campaign_type, description, start_date,
  end_date, participation_url, reward_details, status, confidence_level,
  created_at
) on public.campaigns to anon, authenticated;

grant select (
  id, project_id, title, slug, summary, content, research_type,
  publication_status, published_at, created_at
) on public.research_reports to anon, authenticated;

grant select (
  id, token_id, unlock_date, unlock_amount, percentage_of_total_supply,
  allocation_category, verification_status, source_id, created_at
) on public.token_unlocks to anon, authenticated;

-- Ingestion's public sentiment table: never expose raw_payload.
revoke select on table public.market_sentiment_snapshots from anon, authenticated;
grant select (
  id, provider_id, sentiment_index, classification, observed_at, source_url,
  attribution, collected_at
) on public.market_sentiment_snapshots to anon, authenticated;

-- Public views use security_invoker (PostgreSQL 15+) so RLS on each base
-- table is evaluated as the API caller. The WHERE clauses mirror the
-- publication/verification boundaries in research-access.sql.

create or replace view public.api_projects
with (security_invoker = true)
as
select id, name, slug, description, website_url, whitepaper_url, twitter_url,
       discord_url, github_url, logo_url, sector, sub_sector, project_stage,
       status, headquarters, founded_year, is_featured, discovered_at,
       created_at, updated_at
from public.projects
where confidence_level in ('verified', 'corroborated', 'confirmed');

create or replace view public.api_founders
with (security_invoker = true)
as
select id, name, role, biography, linkedin_url, twitter_url, previous_projects,
       created_at
from public.founders;

create or replace view public.api_project_founders
with (security_invoker = true)
as
select project_id, founder_id
from public.project_founders;

create or replace view public.api_investors
with (security_invoker = true)
as
select id, name, investor_type, website_url, twitter_url, linkedin_url,
       description, created_at
from public.investors;

create or replace view public.api_funding_rounds
with (security_invoker = true)
as
select id, project_id, round_name, amount_usd, announced_date, valuation_usd,
       lead_investor, status, created_at
from public.funding_rounds;

create or replace view public.api_funding_investors
with (security_invoker = true)
as
select funding_round_id, investor_id
from public.funding_investors;

create or replace view public.api_tokens
with (security_invoker = true)
as
select id, project_id, name, symbol, blockchain, contract_address, total_supply,
       circulating_supply, tokenomics_url, listing_status, created_at,
       coingecko_id, asset_platform_id, platforms, max_supply,
       official_reported_circulating_supply, adjusted_circulating_supply,
       adjusted_supply_status, supply_observed_at
from public.tokens;

create or replace view public.api_data_providers
with (security_invoker = true)
as
select id, name, slug, provider_type, website_url, api_documentation_url,
       access_type, is_active, attribution_required, created_at, updated_at
from public.data_providers;

create or replace view public.api_campaigns
with (security_invoker = true)
as
select id, project_id, campaign_name, campaign_type, description, start_date,
       end_date, participation_url, reward_details, status, confidence_level,
       created_at
from public.campaigns
where confidence_level in ('verified', 'corroborated', 'confirmed');

create or replace view public.api_research_reports
with (security_invoker = true)
as
select id, project_id, title, slug, summary, content, research_type,
       publication_status, published_at, created_at
from public.research_reports
where publication_status = 'published';

create or replace view public.api_token_unlocks
with (security_invoker = true)
as
select id, token_id, unlock_date, unlock_amount, percentage_of_total_supply,
       allocation_category, verification_status, source_id, created_at
from public.token_unlocks
where verification_status in ('verified', 'corroborated', 'confirmed');

create or replace view public.api_market_sentiment_snapshots
with (security_invoker = true)
as
select id, provider_id, sentiment_index, classification, observed_at,
       source_url, attribution, collected_at
from public.market_sentiment_snapshots;

-- Grant only the view surface. Underlying base-table SELECT is column-limited.
revoke all on table
  public.api_projects, public.api_founders, public.api_project_founders,
  public.api_investors, public.api_funding_rounds, public.api_funding_investors,
  public.api_tokens, public.api_data_providers, public.api_campaigns,
  public.api_research_reports, public.api_token_unlocks,
  public.api_market_sentiment_snapshots
from anon, authenticated;

grant select on table
  public.api_projects, public.api_founders, public.api_project_founders,
  public.api_investors, public.api_funding_rounds, public.api_funding_investors,
  public.api_tokens, public.api_data_providers, public.api_campaigns,
  public.api_research_reports, public.api_token_unlocks,
  public.api_market_sentiment_snapshots
to anon, authenticated;

commit;

-- Read-only verification. Expected: view security_invoker=true, base-table
-- SELECT privilege false, allowlisted column privilege true, raw_payload false.
select c.relname as view_name,
       c.reloptions,
       has_table_privilege('anon', c.oid, 'select') as anon_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'v'
  and c.relname like 'api\_%' escape '\'
order by c.relname;

select
  has_table_privilege('anon', 'public.tokens', 'select') as anon_table_select,
  has_column_privilege('anon', 'public.tokens', 'supply_methodology', 'select') as anon_supply_methodology,
  has_column_privilege('anon', 'public.tokens', 'symbol', 'select') as anon_token_symbol,
  has_column_privilege('anon', 'public.market_sentiment_snapshots', 'raw_payload', 'select') as anon_raw_payload,
  has_column_privilege('anon', 'public.market_sentiment_snapshots', 'sentiment_index', 'select') as anon_sentiment_index;
