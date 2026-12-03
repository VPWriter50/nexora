alter table public.snapshot_governance_vote_sync_queue
  add column if not exists next_skip integer not null default 0;

update public.snapshot_governance_vote_sync_queue
set next_skip = case
  when status = 'completed' and truncated then records_discovered
  else 0
end;

create index if not exists idx_snapshot_vote_queue_pagination
  on public.snapshot_governance_vote_sync_queue
  (last_attempt_at asc nulls first, proposal_state asc, next_attempt_at, expected_vote_count desc);

create or replace view public.v_snapshot_governance_vote_summary as
select
  q.status,
  q.proposal_state,
  count(*) as proposal_count,
  sum(q.expected_vote_count) as expected_votes,
  sum(q.records_discovered) as latest_discovered_votes,
  sum(q.records_upserted) as latest_upserted_votes,
  sum(case when q.truncated then 1 else 0 end) as truncated_proposals,
  max(q.completed_at) as latest_completed_at,
  sum(q.next_skip) as pagination_offset_advanced,
  sum(greatest(q.expected_vote_count - q.next_skip, 0)) as provider_reported_votes_remaining_estimate
from public.snapshot_governance_vote_sync_queue q
group by q.status, q.proposal_state;

revoke all on public.v_snapshot_governance_vote_summary from anon, authenticated;
grant select on public.v_snapshot_governance_vote_summary to service_role;
