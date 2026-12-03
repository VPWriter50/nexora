alter table public.layer2_project_snapshots rename to ethbeat_project_snapshots;
alter index if exists public.idx_layer2_project_snapshots_slug_time rename to idx_ethbeat_project_snapshots_slug_time;
alter index if exists public.idx_layer2_project_snapshots_layer_time rename to idx_ethbeat_project_snapshots_layer_time;
alter index if exists public.idx_layer2_project_snapshots_stage_time rename to idx_ethbeat_project_snapshots_stage_time;
alter table public.ethbeat_project_snapshots rename constraint layer2_project_snapshots_slug_observed_key to ethbeat_project_snapshots_slug_observed_key;
drop view if exists public.v_ethbeat_latest_layer2_summary;
create view public.v_ethbeat_latest_project_summary with (security_invoker = true) as
with latest as (select max(observed_at) as observed_at from public.ethbeat_project_snapshots),
rows_at_latest as (select s.* from public.ethbeat_project_snapshots s join latest l on l.observed_at=s.observed_at)
select
 max(observed_at) as observed_at,
 count(*)::integer as tracked_project_count,
 count(*) filter(where is_archived is not true)::integer as active_project_count,
 count(*) filter(where layer='layer2')::integer as layer2_project_count,
 count(*) filter(where layer='layer3')::integer as layer3_project_count,
 count(*) filter(where layer='layer2' and is_archived is not true)::integer as active_layer2_project_count,
 count(*) filter(where layer='layer3' and is_archived is not true)::integer as active_layer3_project_count,
 count(*) filter(where layer is null)::integer as projects_without_layer_classification,
 count(*) filter(where stage='Stage 0')::integer as stage_0_count,
 count(*) filter(where stage='Stage 1')::integer as stage_1_count,
 count(*) filter(where stage='Stage 2')::integer as stage_2_count,
 count(*) filter(where tvs_total_usd is not null)::integer as projects_with_tvs,
 sum(tvs_total_usd) filter(where tvs_total_usd is not null) as all_projects_provider_reported_tvs_sum_usd,
 sum(tvs_total_usd) filter(where tvs_total_usd is not null and is_archived is not true) as active_projects_provider_reported_tvs_sum_usd,
 count(*) filter(where is_archived is true)::integer as archived_project_count,
 count(*) filter(where is_under_review is true)::integer as under_review_count
from rows_at_latest;
revoke all on public.v_ethbeat_latest_project_summary from public, anon, authenticated;
grant select on public.v_ethbeat_latest_project_summary to service_role;
comment on table public.ethbeat_project_snapshots is 'Historical ETHBEAT (formerly L2BEAT) project catalogue snapshots, including rollups and other tracked protocols. Provider assessments and TVS are source claims, not NEXORA endorsements or independent audits.';
comment on view public.v_ethbeat_latest_project_summary is 'Service-role-only aggregate of the latest ETHBEAT project catalogue snapshot. TVS sums are provider-reported and not independently verified.';

update public.data_providers
set notes='Live integration: sync-ethbeat-projects. Official API has rate limits; scheduled once daily. Attribute provider as ETHBEAT (formerly L2BEAT). Captures the broad project catalogue, provider-assessed stage/risks, and reported TVS snapshots. The API catalogue includes rollups and other protocols; not every record is an L2. TVS and risk assessments are provider claims, not NEXORA independent verification. API documentation: https://api.ethbeat.org/docs/.'
where slug='l2beat';

do $$
declare existing_job_id bigint;
begin
 select jobid into existing_job_id from cron.job where jobname='nexora-ethbeat-layer2-projects-daily';
 if existing_job_id is not null then perform cron.unschedule(existing_job_id); end if;
 perform cron.schedule('nexora-ethbeat-projects-daily','55 0 * * *',$job$
  select net.http_post(
   url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-ethbeat-projects',
   headers := jsonb_build_object(
    'Content-Type','application/json',
    'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),
    'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')
   ),
   body := '{}'::jsonb,
   timeout_milliseconds := 60000
  );
 $job$);
end $$;