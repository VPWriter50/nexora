-- NEXORA provider quality monitoring and market reconciliation
-- Backend-only views. Do not grant anon/authenticated access.
-- Price deviations are only evaluated when observations are within 15 minutes.
-- The >3% review band is an initial operational heuristic, not an industry standard.

create or replace view public.v_data_provider_quality_summary
with (security_invoker = true)
as
with latest_runs as (
  select distinct on (ir.provider_id)
    ir.provider_id, ir.id as latest_run_id, ir.status as latest_run_status,
    ir.started_at as latest_run_started_at, ir.completed_at as latest_run_completed_at,
    ir.records_discovered as latest_records_discovered,
    ir.records_processed as latest_records_processed,
    ir.records_failed as latest_records_failed,
    ir.error_details as latest_error_details,
    ir.metadata as latest_run_metadata
  from public.ingestion_runs ir
  order by ir.provider_id, ir.started_at desc, ir.created_at desc
),
run_7d as (
  select ir.provider_id,
    count(*) filter (where ir.started_at >= now() - interval '7 days')::integer as runs_last_7d,
    count(*) filter (where ir.started_at >= now() - interval '7 days'
      and ir.status not in ('completed','success','completed_with_warnings'))::integer as non_success_runs_last_7d,
    count(*) filter (where ir.started_at >= now() - interval '7 days'
      and ir.status = 'completed_with_warnings')::integer as warning_runs_last_7d,
    coalesce(sum(ir.records_failed) filter (where ir.started_at >= now() - interval '7 days'),0)::bigint as failed_records_last_7d,
    coalesce(sum((ir.metadata->>'api_credit_count')::numeric) filter (
      where ir.started_at >= now() - interval '7 days'
        and (ir.metadata->>'api_credit_count') ~ '^[0-9]+(\\.[0-9]+)?$'
    ),0) as reported_api_credits_last_7d
  from public.ingestion_runs ir
  group by ir.provider_id
),
market_coverage as (
  select s.provider_id,
    count(*)::bigint as snapshot_rows,
    count(distinct s.token_id)::bigint as covered_tokens,
    max(s.observed_at) as latest_snapshot_at
  from public.token_market_snapshots s
  group by s.provider_id
)
select
  p.id as provider_id, p.name as provider_name, p.slug as provider_slug,
  p.provider_type, p.is_active, p.access_type, p.attribution_required,
  lr.latest_run_id, lr.latest_run_status, lr.latest_run_started_at,
  lr.latest_run_completed_at, lr.latest_records_discovered,
  lr.latest_records_processed, lr.latest_records_failed,
  lr.latest_error_details, lr.latest_run_metadata,
  coalesce(r7.runs_last_7d,0) as runs_last_7d,
  coalesce(r7.non_success_runs_last_7d,0) as non_success_runs_last_7d,
  coalesce(r7.failed_records_last_7d,0) as failed_records_last_7d,
  coalesce(r7.reported_api_credits_last_7d,0) as reported_api_credits_last_7d,
  coalesce(mc.snapshot_rows,0) as market_snapshot_rows,
  coalesce(mc.covered_tokens,0) as market_tokens_covered,
  mc.latest_snapshot_at,
  case when mc.latest_snapshot_at is null then null
       else round((extract(epoch from (now() - mc.latest_snapshot_at))/3600)::numeric,2)
  end as market_data_age_hours,
  coalesce(r7.warning_runs_last_7d,0) as warning_runs_last_7d
from public.data_providers p
left join latest_runs lr on lr.provider_id = p.id
left join run_7d r7 on r7.provider_id = p.id
left join market_coverage mc on mc.provider_id = p.id;

comment on view public.v_data_provider_quality_summary is
'Backend-only provider operations summary: latest ingestion outcome, seven-day run/failure/warning/API-credit aggregates, and token-market snapshot coverage.';

revoke all on public.v_data_provider_quality_summary from public, anon, authenticated;
grant select on public.v_data_provider_quality_summary to service_role;

create or replace view public.v_market_data_reconciliation
with (security_invoker = true)
as
with latest_by_provider as (
  select distinct on (s.token_id, p.slug)
    s.token_id, p.slug as provider_slug, s.price_usd, s.market_cap_usd,
    s.volume_24h_usd, s.price_change_24h_percent, s.observed_at
  from public.token_market_snapshots s
  join public.data_providers p on p.id = s.provider_id
  where p.slug in ('coinmarketcap','coingecko')
  order by s.token_id, p.slug, s.observed_at desc, s.created_at desc
),
paired as (
  select t.id as token_id, t.name as token_name, t.symbol as token_symbol,
    t.coinmarketcap_id, t.coingecko_id,
    cmc.price_usd as cmc_price_usd, cg.price_usd as coingecko_price_usd,
    cmc.market_cap_usd as cmc_market_cap_usd, cg.market_cap_usd as coingecko_market_cap_usd,
    cmc.volume_24h_usd as cmc_volume_24h_usd, cg.volume_24h_usd as coingecko_volume_24h_usd,
    cmc.price_change_24h_percent as cmc_price_change_24h_percent,
    cg.price_change_24h_percent as coingecko_price_change_24h_percent,
    cmc.observed_at as cmc_observed_at, cg.observed_at as coingecko_observed_at
  from public.tokens t
  left join latest_by_provider cmc on cmc.token_id = t.id and cmc.provider_slug = 'coinmarketcap'
  left join latest_by_provider cg on cg.token_id = t.id and cg.provider_slug = 'coingecko'
)
select p.*,
  case when p.cmc_observed_at is not null and p.coingecko_observed_at is not null
       then abs(extract(epoch from (p.cmc_observed_at - p.coingecko_observed_at)))::integer
       else null end as observation_gap_seconds,
  case when p.cmc_price_usd is not null and p.coingecko_price_usd is not null
         and abs(extract(epoch from (p.cmc_observed_at - p.coingecko_observed_at))) <= 900
         and ((p.cmc_price_usd + p.coingecko_price_usd) / 2) <> 0
       then round((abs(p.cmc_price_usd - p.coingecko_price_usd)
          / ((p.cmc_price_usd + p.coingecko_price_usd) / 2) * 100)::numeric,4)
       else null end as aligned_price_deviation_percent,
  case
    when p.cmc_price_usd is null and p.coingecko_price_usd is null then 'no_market_data'
    when p.cmc_price_usd is null then 'missing_coinmarketcap'
    when p.coingecko_price_usd is null then 'missing_coingecko'
    when abs(extract(epoch from (p.cmc_observed_at - p.coingecko_observed_at))) > 900 then 'timestamps_not_aligned'
    when ((p.cmc_price_usd + p.coingecko_price_usd) / 2) = 0 then 'zero_price_uncomparable'
    when abs(p.cmc_price_usd - p.coingecko_price_usd)
         / nullif((p.cmc_price_usd + p.coingecko_price_usd) / 2,0) > 0.03 then 'review_price_deviation_over_3pct'
    else 'within_initial_3pct_review_band'
  end as reconciliation_status,
  case when p.cmc_observed_at is not null
       then round((extract(epoch from (now() - p.cmc_observed_at))/3600)::numeric,2) end as cmc_age_hours,
  case when p.coingecko_observed_at is not null
       then round((extract(epoch from (now() - p.coingecko_observed_at))/3600)::numeric,2) end as coingecko_age_hours
from paired p;

comment on view public.v_market_data_reconciliation is
'Backend-only latest CMC/CoinGecko token reconciliation. Price deviation is evaluated only when observations are within 15 minutes; >3% is an initial review heuristic, not an industry-standard error threshold.';

revoke all on public.v_market_data_reconciliation from public, anon, authenticated;
grant select on public.v_market_data_reconciliation to service_role;
