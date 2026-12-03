create index if not exists idx_snapshot_vote_queue_active_fairness
  on public.snapshot_governance_vote_sync_queue
  (last_attempt_at asc nulls first, proposal_state asc, expected_vote_count desc);
