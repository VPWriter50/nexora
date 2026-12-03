create table if not exists public.ethbeat_crops_project_snapshots (
 id uuid primary key default gen_random_uuid(), project_id text not null, project_slug text, project_name text,
 in_garden boolean, crops jsonb not null default '{}'::jsonb, attestation jsonb not null default '{}'::jsonb,
 attestation_metadata jsonb not null default '{}'::jsonb, source_generated_at bigint, source_commit text,
 source_url text not null default 'https://crops.ethbeat.org/v1/crops.json', raw_payload jsonb not null,
 observed_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index if not exists idx_ethbeat_crops_project_time on public.ethbeat_crops_project_snapshots(project_id,observed_at desc);
create index if not exists idx_ethbeat_crops_garden_time on public.ethbeat_crops_project_snapshots(in_garden,observed_at desc);
alter table public.ethbeat_crops_project_snapshots enable row level security;
revoke all on public.ethbeat_crops_project_snapshots from public,anon,authenticated;
grant all on public.ethbeat_crops_project_snapshots to service_role;
comment on table public.ethbeat_crops_project_snapshots is 'ETHBEAT CROPS protocol reviews. Ratings and reasoning are provider assessments and can change; attestation proves the reviewed project set, not the ratings, and is not a security audit or certification.';
create table if not exists public.ethbeat_project_contract_snapshots (
 id uuid primary key default gen_random_uuid(), project_id text not null, project_slug text, project_name text,
 contract_name text, contract_address text not null, chain text, source_url text not null, raw_payload jsonb not null,
 observed_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index if not exists idx_ethbeat_contract_address_chain on public.ethbeat_project_contract_snapshots(contract_address,chain);
create index if not exists idx_ethbeat_contract_project_time on public.ethbeat_project_contract_snapshots(project_id,observed_at desc);
alter table public.ethbeat_project_contract_snapshots enable row level security;
revoke all on public.ethbeat_project_contract_snapshots from public,anon,authenticated;
grant all on public.ethbeat_project_contract_snapshots to service_role;
comment on table public.ethbeat_project_contract_snapshots is 'ETHBEAT-reported project contract mappings; provider claims retained with provenance and not independently verified.';
create table if not exists public.ethbeat_project_token_snapshots (
 id uuid primary key default gen_random_uuid(), project_id text not null, project_slug text, project_name text,
 provider_token_id text, token_name text, token_symbol text, source_type text, category text,
 price_usd numeric, value_usd numeric, amount numeric, addresses jsonb not null default '[]'::jsonb,
 is_gas_token boolean, is_associated boolean, bridged_using jsonb, source_timestamp bigint,
 source_url text not null, raw_payload jsonb not null, observed_at timestamptz not null default now(),
 created_at timestamptz not null default now()
);
create index if not exists idx_ethbeat_token_project_time on public.ethbeat_project_token_snapshots(project_id,observed_at desc);
create index if not exists idx_ethbeat_token_symbol on public.ethbeat_project_token_snapshots(token_symbol);
alter table public.ethbeat_project_token_snapshots enable row level security;
revoke all on public.ethbeat_project_token_snapshots from public,anon,authenticated;
grant all on public.ethbeat_project_token_snapshots to service_role;
comment on table public.ethbeat_project_token_snapshots is 'ETHBEAT-reported token associations and balances; values are provider-supplied and must not be treated as independently verified prices or supply data.';
create table if not exists public.ethbeat_project_detail_sync_queue (
 id uuid primary key default gen_random_uuid(), project_id text not null, project_slug text, project_name text,
 detail_type text not null check (detail_type in ('contracts','tokens')),
 status text not null default 'queued' check (status in ('queued','running','completed','not_available','retry')),
 attempt_count integer not null default 0, next_attempt_at timestamptz not null default now(),
 last_attempt_at timestamptz, completed_at timestamptz, records_discovered integer not null default 0,
 records_processed integer not null default 0, last_error text, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), constraint ethbeat_project_detail_queue_unique unique(project_id,detail_type)
);
create index if not exists idx_ethbeat_project_detail_queue on public.ethbeat_project_detail_sync_queue(status,next_attempt_at,attempt_count);
alter table public.ethbeat_project_detail_sync_queue enable row level security;
revoke all on public.ethbeat_project_detail_sync_queue from public,anon,authenticated;
grant all on public.ethbeat_project_detail_sync_queue to service_role;
comment on table public.ethbeat_project_detail_sync_queue is 'Rate-controlled persistent work queue for ETHBEAT per-project contract/token API endpoints.';
insert into public.ethbeat_project_detail_sync_queue(project_id,project_slug,project_name,detail_type)
with latest as (select distinct on(provider_project_id) provider_project_id,project_slug,project_name from public.ethbeat_project_snapshots order by provider_project_id,observed_at desc)
select provider_project_id,project_slug,project_name,kind from latest cross join (values('contracts'),('tokens')) v(kind)
on conflict(project_id,detail_type) do update set project_slug=excluded.project_slug,project_name=excluded.project_name,updated_at=now();
create or replace view public.v_ethbeat_project_detail_queue_summary with (security_invoker=true) as
select detail_type,status,count(*)::integer as task_count,sum(records_discovered)::bigint as records_discovered,sum(records_processed)::bigint as records_processed,max(last_attempt_at) as latest_attempt_at,max(completed_at) as latest_completion_at from public.ethbeat_project_detail_sync_queue group by detail_type,status;
revoke all on public.v_ethbeat_project_detail_queue_summary from public,anon,authenticated;
grant select on public.v_ethbeat_project_detail_queue_summary to service_role;
do $$ declare j bigint; begin
 select jobid into j from cron.job where jobname='nexora-ethbeat-crops-daily'; if j is not null then perform cron.unschedule(j); end if;
 perform cron.schedule('nexora-ethbeat-crops-daily','1 1 * * *',$job$ select net.http_post(url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-ethbeat-crops',headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),body := '{}'::jsonb,timeout_milliseconds := 60000); $job$);
 select jobid into j from cron.job where jobname='nexora-ethbeat-project-details-daily'; if j is not null then perform cron.unschedule(j); end if;
 perform cron.schedule('nexora-ethbeat-project-details-daily','5 1 * * *',$job$ select net.http_post(url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-ethbeat-project-details',headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),body := '{}'::jsonb,timeout_milliseconds := 60000); $job$);
end $$;