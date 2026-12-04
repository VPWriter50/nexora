-- Recover Snapshot proposals whose vote totals exceed the Hub's 5,000 skip ceiling.
-- Split each proposal's active period into six-hour windows; each window has its own
-- bounded offset checkpoint. The Edge Function subdivides saturated windows further.
create table if not exists public.snapshot_governance_vote_window_sync_queue (
  id uuid primary key default gen_random_uuid(),
  proposal_id text not null,
  space_id text not null,
  proposal_title text,
  expected_vote_count bigint,
  window_start_at timestamptz not null,
  window_end_at timestamptz not null,
  window_depth smallint not null default 0,
  status text not null default 'queued'
    check (status in ('queued','running','retry','completed','split','truncated')),
  attempt_count integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_attempt_at timestamptz,
  completed_at timestamptz,
  records_discovered bigint not null default 0,
  records_upserted bigint not null default 0,
  pages_fetched integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint snapshot_vote_window_bounds check (window_end_at > window_start_at),
  constraint snapshot_vote_window_depth check (window_depth between 0 and 4),
  constraint snapshot_vote_window_unique unique (proposal_id, window_start_at, window_end_at)
);

create index if not exists idx_snapshot_vote_window_queue_due
  on public.snapshot_governance_vote_window_sync_queue (status, next_attempt_at, window_start_at);
create index if not exists idx_snapshot_vote_window_queue_proposal
  on public.snapshot_governance_vote_window_sync_queue (proposal_id, status);

alter table public.snapshot_governance_vote_window_sync_queue enable row level security;
revoke all on public.snapshot_governance_vote_window_sync_queue from public, anon, authenticated;
grant all on public.snapshot_governance_vote_window_sync_queue to service_role;

-- Seed only proposals explicitly marked truncated by the original bounded-offset queue.
-- Use the latest stored proposal snapshot to define the active voting interval.
with latest_proposals as (
  select distinct on (p.proposal_id)
    p.proposal_id, p.space_id, p.title, p.start_at, p.end_at
  from public.snapshot_governance_proposal_snapshots p
  order by p.proposal_id, p.observed_at desc
),
seed as (
  select
    q.proposal_id,
    q.space_id,
    q.proposal_title,
    q.expected_vote_count,
    gs.window_start_at,
    least(gs.window_start_at + interval '6 hours', lp.end_at) as window_end_at
  from public.snapshot_governance_vote_sync_queue q
  join latest_proposals lp on lp.proposal_id = q.proposal_id
  cross join lateral generate_series(
    lp.start_at,
    lp.end_at - interval '1 microsecond',
    interval '6 hours'
  ) as gs(window_start_at)
  where q.truncated = true
    and lp.start_at is not null
    and lp.end_at is not null
    and lp.end_at > lp.start_at
)
insert into public.snapshot_governance_vote_window_sync_queue (
  proposal_id, space_id, proposal_title, expected_vote_count,
  window_start_at, window_end_at
)
select proposal_id, space_id, proposal_title, expected_vote_count,
       window_start_at, window_end_at
from seed
where window_end_at > window_start_at
on conflict (proposal_id, window_start_at, window_end_at) do nothing;
