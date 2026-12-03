create table if not exists public.snapshot_governance_space_snapshots (
 id uuid primary key default gen_random_uuid(), space_id text not null, space_name text, about text, network text, symbol text,
 raw_payload jsonb not null, source_url text not null default 'https://hub.snapshot.org/graphql',
 observed_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index if not exists idx_snapshot_spaces_id_time on public.snapshot_governance_space_snapshots(space_id,observed_at desc);
alter table public.snapshot_governance_space_snapshots enable row level security;
revoke all on public.snapshot_governance_space_snapshots from public,anon,authenticated;
grant all on public.snapshot_governance_space_snapshots to service_role;
create table if not exists public.snapshot_governance_proposal_snapshots (
 id uuid primary key default gen_random_uuid(), proposal_id text not null, space_id text not null, space_name text, title text, body text,
 choices jsonb not null default '[]'::jsonb, start_at timestamptz, end_at timestamptz, snapshot_block text, proposal_state text,
 author text, source_created_at timestamptz, scores jsonb, scores_by_strategy jsonb, scores_total numeric,
 scores_updated_at timestamptz, vote_count bigint, network text, strategies jsonb, raw_payload jsonb not null,
 source_url text not null default 'https://hub.snapshot.org/graphql', observed_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index if not exists idx_snapshot_proposals_space_time on public.snapshot_governance_proposal_snapshots(space_id,observed_at desc);
create index if not exists idx_snapshot_proposals_id_time on public.snapshot_governance_proposal_snapshots(proposal_id,observed_at desc);
create index if not exists idx_snapshot_proposals_state_end on public.snapshot_governance_proposal_snapshots(proposal_state,end_at desc);
alter table public.snapshot_governance_proposal_snapshots enable row level security;
revoke all on public.snapshot_governance_proposal_snapshots from public,anon,authenticated;
grant all on public.snapshot_governance_proposal_snapshots to service_role;
insert into public.data_providers(name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values('Snapshot Governance','snapshot_governance','Off-chain DAO governance spaces, proposals and voting results','https://snapshot.org/','https://github.com/snapshot-labs/snapshot-docs/blob/master/tools/api/README.md','public_no_key_rate_limited',true,false,'Public Hub GraphQL API. Official documentation states a default limit of 60 requests/minute. Initial sync captures 100 recently created spaces and up to 100 recent proposals across those spaces per daily run; vote-level detail is a separate, targeted extension.')
on conflict(slug) do update set name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,is_active=true,attribution_required=excluded.attribution_required,notes=excluded.notes,updated_at=now();
do $$ declare j bigint; begin
 select jobid into j from cron.job where jobname='nexora-snapshot-governance-daily'; if j is not null then perform cron.unschedule(j); end if;
 perform cron.schedule('nexora-snapshot-governance-daily','10 1 * * *',$job$ select net.http_post(url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-snapshot-governance',headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),body := '{}'::jsonb,timeout_milliseconds := 60000); $job$);
end $$;