-- Internal operational health view for ETHBEAT project-detail and Snapshot vote ingestion.
-- This view is intentionally service_role-only; it exposes queue and ingestion metadata.
create or replace view public.v_nexora_ingestion_operations_health
with (security_invoker = true)
as
with ethbeat_queue as (
  select
    count(*)::bigint as queue_total,
    count(*) filter (where status = 'completed')::bigint as completed_count,
    count(*) filter (where status = 'queued')::bigint as queued_count,
    count(*) filter (where status = 'retry')::bigint as retry_count,
    count(*) filter (where status = 'running')::bigint as running_count,
    count(*) filter (where status = 'not_available')::bigint as not_available_count,
    0::bigint as truncated_count
  from public.ethbeat_project_detail_sync_queue
),
snapshot_queue as (
  select
    count(*)::bigint as queue_total,
    count(*) filter (where status = 'completed')::bigint as completed_count,
    count(*) filter (where status = 'queued')::bigint as queued_count,
    count(*) filter (where status = 'retry')::bigint as retry_count,
    count(*) filter (where status = 'running')::bigint as running_count,
    0::bigint as not_available_count,
    count(*) filter (where truncated)::bigint as truncated_count
  from public.snapshot_governance_vote_sync_queue
),
latest_runs as (
  select distinct on (dp.slug)
    dp.slug,
    ir.status as latest_run_status,
    ir.started_at as latest_run_started_at,
    ir.completed_at as latest_run_completed_at,
    ir.records_discovered as latest_records_discovered,
    ir.records_processed as latest_records_processed,
    ir.records_failed as latest_records_failed,
    ir.error_details as latest_error_details
  from public.ingestion_runs ir
  join public.data_providers dp on dp.id = ir.provider_id
  where ir.run_type in ('ethbeat_project_details_sync', 'snapshot_governance_votes_sync')
  order by dp.slug, ir.started_at desc
)
select
  'ethbeat'::text as source,
  'ETHBEAT project contracts and tokens'::text as source_description,
  e.queue_total,
  e.completed_count,
  e.queued_count,
  e.retry_count,
  e.running_count,
  e.not_available_count,
  e.truncated_count,
  l.latest_run_status,
  l.latest_run_started_at,
  l.latest_run_completed_at,
  l.latest_records_discovered,
  l.latest_records_processed,
  l.latest_records_failed,
  l.latest_error_details
from ethbeat_queue e
left join latest_runs l on l.slug = 'l2beat'
union all
select
  'snapshot_governance'::text as source,
  'Snapshot individual governance votes'::text as source_description,
  s.queue_total,
  s.completed_count,
  s.queued_count,
  s.retry_count,
  s.running_count,
  s.not_available_count,
  s.truncated_count,
  l.latest_run_status,
  l.latest_run_started_at,
  l.latest_run_completed_at,
  l.latest_records_discovered,
  l.latest_records_processed,
  l.latest_records_failed,
  l.latest_error_details
from snapshot_queue s
left join latest_runs l on l.slug = 'snapshot_governance';

revoke all on public.v_nexora_ingestion_operations_health from public, anon, authenticated;
grant select on public.v_nexora_ingestion_operations_health to service_role;
