drop view if exists public.v_ethbeat_latest_project_summary;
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
 sum(tvs_total_usd) filter(where tvs_total_usd is not null) as non_deduplicated_sum_of_project_reported_tvs_usd,
 sum(tvs_total_usd) filter(where tvs_total_usd is not null and is_archived is not true) as active_projects_non_deduplicated_sum_of_project_reported_tvs_usd,
 count(*) filter(where is_archived is true)::integer as archived_project_count,
 count(*) filter(where is_under_review is true)::integer as under_review_count,
 'Non-deduplicated sum across project records; may include overlapping exposures and must not be interpreted as total market TVL or unique assets.'::text as tvs_aggregation_caveat
from rows_at_latest;
revoke all on public.v_ethbeat_latest_project_summary from public, anon, authenticated;
grant select on public.v_ethbeat_latest_project_summary to service_role;
comment on view public.v_ethbeat_latest_project_summary is 'Service-role-only aggregate of latest ETHBEAT project catalogue snapshot. TVS sums are non-deduplicated provider-reported project values, may overlap, and are not a global market TVL.';