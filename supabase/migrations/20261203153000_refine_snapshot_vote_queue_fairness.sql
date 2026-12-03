create index if not exists idx_snapshot_vote_queue_attempt_order
  on public.snapshot_governance_vote_sync_queue (last_attempt_at asc nulls first, expected_vote_count desc);

create or replace view public.v_snapshot_governance_latest_vote_feed as
select
  v.vote_id,
  v.proposal_id,
  q.proposal_title,
  q.proposal_state,
  v.space_id,
  v.voter,
  v.voting_power,
  v.voting_power_state,
  v.source_created_at,
  v.choice,
  v.first_seen_at,
  v.last_seen_at
from public.snapshot_governance_vote_snapshots v
left join public.snapshot_governance_vote_sync_queue q using (proposal_id);

revoke all on public.v_snapshot_governance_latest_vote_feed from anon, authenticated;
grant select on public.v_snapshot_governance_latest_vote_feed to service_role;

select cron.unschedule(jobid)
from cron.job
where jobname = 'nexora-snapshot-governance-votes-daily';

select cron.schedule(
  'nexora-snapshot-governance-votes-daily',
  '20 1 * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-snapshot-governance-votes',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),
        'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000
    );
  $job$
);
