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
    coalesce(sum(greatest(coalesce(ir.records_failed,0) - coalesce(
      case
        when (coalesce(ir.metadata->>'skipped_unmatched_or_ambiguous',
                       ir.metadata->>'skipped_unmatched_or_ambiguous_symbols')) ~ '^[0-9]+$'
        then coalesce(ir.metadata->>'skipped_unmatched_or_ambiguous',
                      ir.metadata->>'skipped_unmatched_or_ambiguous_symbols')::bigint
        else 0
      end,0),0)) filter (where ir.started_at >= now() - interval '7 days'),0)::bigint as failed_records_last_7d,
    coalesce(sum(case
      when (coalesce(ir.metadata->>'skipped_unmatched_or_ambiguous',
                     ir.metadata->>'skipped_unmatched_or_ambiguous_symbols')) ~ '^[0-9]+$'
      then coalesce(ir.metadata->>'skipped_unmatched_or_ambiguous',
                    ir.metadata->>'skipped_unmatched_or_ambiguous_symbols')::bigint
      else 0 end) filter (where ir.started_at >= now() - interval '7 days'),0)::bigint as skipped_unmatched_records_last_7d,
    coalesce(sum((ir.metadata->>'api_credit_count')::numeric) filter (
      where ir.started_at >= now() - interval '7 days'
        and (ir.metadata->>'api_credit_count') ~ '^[0-9]+(\\.[0-9]+)?$'
    ),0) as reported_api_credits_last_7d
  from public.ingestion_runs ir
  group by ir.provider_id
),
market_coverage as (
  select s.provider_id, count(*)::bigint as snapshot_rows,
    count(distinct s.token_id)::bigint as covered_tokens, max(s.observed_at) as latest_snapshot_at
  from public.token_market_snapshots s group by s.provider_id
)
select p.id as provider_id, p.name as provider_name, p.slug as provider_slug,
  p.provider_type, p.is_active, p.access_type, p.attribution_required,
  lr.latest_run_id, lr.latest_run_status, lr.latest_run_started_at, lr.latest_run_completed_at,
  lr.latest_records_discovered, lr.latest_records_processed, lr.latest_records_failed,
  lr.latest_error_details, lr.latest_run_metadata,
  coalesce(r7.runs_last_7d,0) as runs_last_7d,
  coalesce(r7.non_success_runs_last_7d,0) as non_success_runs_last_7d,
  coalesce(r7.failed_records_last_7d,0) as failed_records_last_7d,
  coalesce(r7.reported_api_credits_last_7d,0) as reported_api_credits_last_7d,
  coalesce(mc.snapshot_rows,0) as market_snapshot_rows,
  coalesce(mc.covered_tokens,0) as market_tokens_covered, mc.latest_snapshot_at,
  case when mc.latest_snapshot_at is null then null
    else round((extract(epoch from (now() - mc.latest_snapshot_at))/3600)::numeric,2) end as market_data_age_hours,
  coalesce(r7.warning_runs_last_7d,0) as warning_runs_last_7d,
  coalesce(r7.skipped_unmatched_records_last_7d,0) as skipped_unmatched_records_last_7d
from public.data_providers p
left join latest_runs lr on lr.provider_id=p.id
left join run_7d r7 on r7.provider_id=p.id
left join market_coverage mc on mc.provider_id=p.id;

comment on view public.v_data_provider_quality_summary is
'Backend-only provider operations summary. Failed records exclude records explicitly classified as unmatched/ambiguous skips; skipped records are reported separately.';