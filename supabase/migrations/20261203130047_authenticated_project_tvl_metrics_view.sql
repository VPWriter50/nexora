drop view if exists public.v_research_project_metrics;
drop policy if exists "authenticated_read_public_project_metrics" on public.project_metrics_snapshots;
create policy "authenticated_read_public_project_metrics"
on public.project_metrics_snapshots
for select to authenticated
using (metric_name = 'total_value_locked');

grant select (project_id, metric_name, metric_value, metric_unit, observed_at, source_url, metadata)
on public.project_metrics_snapshots to authenticated;

create view public.v_research_project_metrics
with (security_invoker = true, security_barrier = true)
as
select distinct on (project_id, metric_name)
  project_id, metric_name, metric_value, metric_unit, observed_at, source_url, metadata
from public.project_metrics_snapshots
where metric_name = 'total_value_locked'
order by project_id, metric_name, observed_at desc;

revoke all on public.v_research_project_metrics from public, anon, authenticated;
grant select on public.v_research_project_metrics to authenticated;
