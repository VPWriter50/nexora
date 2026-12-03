create table if not exists public.tally_governor_snapshots (
 id uuid primary key default gen_random_uuid(), governor_id text not null, governor_name text, chain_id text not null,
 token_stats jsonb, proposal_stats jsonb, raw_payload jsonb not null,
 source_url text not null default 'https://api.tally.xyz/query', observed_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index if not exists idx_tally_governor_chain_time on public.tally_governor_snapshots(chain_id,observed_at desc);
create index if not exists idx_tally_governor_id_time on public.tally_governor_snapshots(governor_id,observed_at desc);
alter table public.tally_governor_snapshots enable row level security;
revoke all on public.tally_governor_snapshots from public,anon,authenticated;
grant all on public.tally_governor_snapshots to service_role;
create table if not exists public.tally_proposal_snapshots (
 id uuid primary key default gen_random_uuid(), proposal_id text not null, chain_id text not null, proposal_title text, eta text,
 governor_name text, vote_stats jsonb, source_url text not null default 'https://api.tally.xyz/query', raw_payload jsonb not null,
 observed_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index if not exists idx_tally_proposal_chain_time on public.tally_proposal_snapshots(chain_id,observed_at desc);
create index if not exists idx_tally_proposal_id_time on public.tally_proposal_snapshots(proposal_id,observed_at desc);
alter table public.tally_proposal_snapshots enable row level security;
revoke all on public.tally_proposal_snapshots from public,anon,authenticated;
grant all on public.tally_proposal_snapshots to service_role;
insert into public.data_providers(name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values('Tally Governance','tally_governance','On-chain DAO governors, proposals and vote statistics','https://tally.xyz/','https://docs.tally.xyz/tally-api/welcome','api_key_required_pending',false,false,'GraphQL API endpoint https://api.tally.xyz/query. Requires a Tally API key in Supabase Edge Function secret TALLY_API_KEY, sent in Api-Key header. Use the official Governors and Proposals query families; other query families and mutations may change. Integration schema and function are deployed but provider remains inactive until an authenticated live test succeeds.')
on conflict(slug) do update set name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,is_active=false,attribution_required=excluded.attribution_required,notes=excluded.notes,updated_at=now();
do $$ declare j bigint; begin
 select jobid into j from cron.job where jobname='nexora-tally-governance-daily'; if j is not null then perform cron.unschedule(j); end if;
 perform cron.schedule('nexora-tally-governance-daily','15 1 * * *',$job$ select net.http_post(url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-tally-governance',headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),body := '{}'::jsonb,timeout_milliseconds := 60000); $job$);
end $$;