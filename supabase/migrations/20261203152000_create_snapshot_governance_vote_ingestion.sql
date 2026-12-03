create table if not exists public.snapshot_governance_vote_snapshots (
  id uuid primary key default gen_random_uuid(),
  vote_id text not null unique,
  proposal_id text not null,
  space_id text not null,
  voter text,
  voting_power numeric,
  voting_power_by_strategy jsonb,
  voting_power_state text,
  source_created_at timestamptz,
  choice jsonb,
  raw_payload jsonb not null,
  source_url text not null default 'https://hub.snapshot.org/graphql',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_snapshot_vote_proposal_created
  on public.snapshot_governance_vote_snapshots (proposal_id, source_created_at desc);
create index if not exists idx_snapshot_vote_space_created
  on public.snapshot_governance_vote_snapshots (space_id, source_created_at desc);
create index if not exists idx_snapshot_vote_voter
  on public.snapshot_governance_vote_snapshots (voter);

create table if not exists public.snapshot_governance_vote_sync_queue (
  proposal_id text primary key,
  space_id text not null,
  proposal_title text,
  proposal_state text,
  expected_vote_count bigint not null default 0,
  status text not null default 'queued'
    check (status in ('queued','running','completed','retry','not_available')),
  attempt_count integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_attempt_at timestamptz,
  completed_at timestamptz,
  records_discovered bigint not null default 0,
  records_upserted bigint not null default 0,
  pages_fetched integer not null default 0,
  truncated boolean not null default false,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_snapshot_vote_queue_ready
  on public.snapshot_governance_vote_sync_queue (next_attempt_at, expected_vote_count desc)
  where status in ('queued','retry','completed');

alter table public.snapshot_governance_vote_snapshots enable row level security;
alter table public.snapshot_governance_vote_sync_queue enable row level security;
revoke all on public.snapshot_governance_vote_snapshots from anon, authenticated;
revoke all on public.snapshot_governance_vote_sync_queue from anon, authenticated;
grant all on public.snapshot_governance_vote_snapshots to service_role;
grant all on public.snapshot_governance_vote_sync_queue to service_role;

create or replace function public.enqueue_snapshot_governance_vote_task()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(new.vote_count, 0) > 0 then
    insert into public.snapshot_governance_vote_sync_queue
      (proposal_id, space_id, proposal_title, proposal_state, expected_vote_count, status, next_attempt_at, updated_at)
    values
      (new.proposal_id, new.space_id, new.title, new.proposal_state, new.vote_count, 'queued', now(), now())
    on conflict (proposal_id) do update set
      space_id = excluded.space_id,
      proposal_title = excluded.proposal_title,
      proposal_state = excluded.proposal_state,
      expected_vote_count = excluded.expected_vote_count,
      next_attempt_at = case
        when public.snapshot_governance_vote_sync_queue.status in ('completed','not_available')
          and public.snapshot_governance_vote_sync_queue.next_attempt_at <= now()
        then now() else public.snapshot_governance_vote_sync_queue.next_attempt_at end,
      status = case when public.snapshot_governance_vote_sync_queue.status = 'not_available'
        then 'queued' else public.snapshot_governance_vote_sync_queue.status end,
      updated_at = now();
  end if;
  return new;
end;
$$;
drop trigger if exists trg_enqueue_snapshot_governance_vote_task on public.snapshot_governance_proposal_snapshots;
create trigger trg_enqueue_snapshot_governance_vote_task
after insert on public.snapshot_governance_proposal_snapshots
for each row execute function public.enqueue_snapshot_governance_vote_task();

insert into public.snapshot_governance_vote_sync_queue
  (proposal_id, space_id, proposal_title, proposal_state, expected_vote_count, status, next_attempt_at)
select distinct on (proposal_id)
  proposal_id, space_id, title, proposal_state, coalesce(vote_count,0), 'queued', now()
from public.snapshot_governance_proposal_snapshots
where coalesce(vote_count,0) > 0
order by proposal_id, observed_at desc
on conflict (proposal_id) do update set
  space_id = excluded.space_id,
  proposal_title = excluded.proposal_title,
  proposal_state = excluded.proposal_state,
  expected_vote_count = excluded.expected_vote_count,
  updated_at = now();

create or replace view public.v_snapshot_governance_vote_summary as
select q.status, q.proposal_state, count(*) as proposal_count,
  sum(q.expected_vote_count) as expected_votes,
  sum(q.records_discovered) as latest_discovered_votes,
  sum(q.records_upserted) as latest_upserted_votes,
  sum(case when q.truncated then 1 else 0 end) as truncated_proposals,
  max(q.completed_at) as latest_completed_at
from public.snapshot_governance_vote_sync_queue q
group by q.status, q.proposal_state;
revoke all on public.v_snapshot_governance_vote_summary from anon, authenticated;
grant select on public.v_snapshot_governance_vote_summary to service_role;

select cron.schedule('nexora-snapshot-governance-votes-daily','20 1 * * *',$job$
select net.http_post(
  url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-snapshot-governance-votes',
  headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),
  body := '{}'::jsonb, timeout_milliseconds := 60000);
$job$);
