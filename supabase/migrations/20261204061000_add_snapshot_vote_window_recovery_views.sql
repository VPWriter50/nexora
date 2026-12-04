-- Service-role-only per-proposal recovery coverage and consolidated ingestion operations.
create or replace view public.v_snapshot_vote_window_recovery_summary
with (security_invoker = true)
as
with window_rollup as (
  select
    proposal_id,
    max(space_id) as space_id,
    max(proposal_title) as proposal_title,
    max(expected_vote_count) as expected_vote_count,
    count(*)::bigint as total_windows,
    count(*) filter (where status = 'completed')::bigint as completed_windows,
    count(*) filter (where status = 'queued')::bigint as queued_windows,
    count(*) filter (where status = 'retry')::bigint as retry_windows,
    count(*) filter (where status = 'running')::bigint as running_windows,
    count(*) filter (where status = 'split')::bigint as split_windows,
    count(*) filter (where status = 'truncated')::bigint as truncated_windows,
    coalesce(sum(records_discovered), 0)::bigint as window_votes_seen,
    coalesce(sum(records_upserted), 0)::bigint as window_vote_rows_touched
  from public.snapshot_governance_vote_window_sync_queue
  group by proposal_id
),
vote_rollup as (
  select proposal_id, count(distinct vote_id)::bigint as stored_vote_rows
  from public.snapshot_governance_vote_snapshots
  group by proposal_id
)
select
  w.proposal_id,
  w.space_id,
  w.proposal_title,
  w.expected_vote_count,
  w.total_windows,
  w.completed_windows,
  w.queued_windows,
  w.retry_windows,
  w.running_windows,
  w.split_windows,
  w.truncated_windows,
  w.window_votes_seen,
  w.window_vote_rows_touched,
  coalesce(v.stored_vote_rows, 0)::bigint as stored_vote_rows,
  greatest(coalesce(w.expected_vote_count, 0) - coalesce(v.stored_vote_rows, 0), 0)::bigint as expected_votes_not_yet_stored,
  case
    when coalesce(w.expected_vote_count, 0) = 0 then null
    else round(100.0 * coalesce(v.stored_vote_rows, 0) / w.expected_vote_count, 2)
  end as stored_coverage_percent
from window_rollup w
left join vote_rollup v on v.proposal_id = w.proposal_id;

revoke all on public.v_snapshot_vote_window_recovery_summary from public, anon, authenticated;
grant select on public.v_snapshot_vote_window_recovery_summary to service_role;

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
    0::bigint as truncated_count,
    0::bigint as split_count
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
    count(*) filter (where truncated)::bigint as truncated_count,
    0::bigint as split_count
  from public.snapshot_governance_vote_sync_queue
),
window_queue as (
  select
    count(*)::bigint as queue_total,
    count(*) filter (where status = 'completed')::bigint as completed_count,
    count(*) filter (where status = 'queued')::bigint as queued_count,
    count(*) filter (where status = 'retry')::bigint as retry_count,
    count(*) filter (where status = 'running')::bigint as running_count,
    0::bigint as not_available_count,
    count(*) filter (where status = 'truncated')::bigint as truncated_count,
    count(*) filter (where status = 'split')::bigint as split_count
  from public.snapshot_governance_vote_window_sync_queue
),
latest_runs as (
  select distinct on (dp.slug, ir.run_type)
    dp.slug,
    ir.run_type,
    ir.status as latest_run_status,
    ir.started_at as latest_run_started_at,
    ir.completed_at as latest_run_completed_at,
    ir.records_discovered as latest_records_discovered,
    ir.records_processed as latest_records_processed,
    ir.records_failed as latest_records_failed,
    ir.error_details as latest_error_details
  from public.ingestion_runs ir
  join public.data_providers dp on dp.id = ir.provider_id
  where ir.run_type in (
    'ethbeat_project_details_sync',
    'snapshot_governance_votes_sync',
    'snapshot_governance_vote_windows_sync'
  )
  order by dp.slug, ir.run_type, ir.started_at desc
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
  l.latest_error_details,
  e.split_count
from ethbeat_queue e
left join latest_runs l on l.slug = 'l2beat' and l.run_type = 'ethbeat_project_details_sync'
union all
select
  'snapshot_governance'::text,
  'Snapshot proposal-level vote queue'::text,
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
  l.latest_error_details,
  s.split_count
from snapshot_queue s
left join latest_runs l on l.slug = 'snapshot_governance' and l.run_type = 'snapshot_governance_votes_sync'
union all
select
  'snapshot_vote_window_recovery'::text,
  'Snapshot vote recovery by created-time windows'::text,
  w.queue_total,
  w.completed_count,
  w.queued_count,
  w.retry_count,
  w.running_count,
  w.not_available_count,
  w.truncated_count,
  l.latest_run_status,
  l.latest_run_started_at,
  l.latest_run_completed_at,
  l.latest_records_discovered,
  l.latest_records_processed,
  l.latest_records_failed,
  l.latest_error_details,
  w.split_count
from window_queue w
left join latest_runs l on l.slug = 'snapshot_governance' and l.run_type = 'snapshot_governance_vote_windows_sync';

revoke all on public.v_nexora_ingestion_operations_health from public, anon, authenticated;
grant select on public.v_nexora_ingestion_operations_health to service_role;
