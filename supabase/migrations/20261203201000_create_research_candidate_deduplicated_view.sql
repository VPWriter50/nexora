-- Deduplicate candidate URLs across research tasks without promoting leads to evidence.
-- Cross-project reuse and existing source URL matches remain explicit review flags.

create or replace view public.v_research_candidate_deduplicated
with (security_invoker = true)
as
select
  t.candidate_source_url,
  min(t.candidate_source_title) as candidate_source_title,
  min(t.candidate_source_type) as candidate_source_type,
  min(t.candidate_publisher) as candidate_publisher,
  min(t.candidate_reliability_level) as candidate_reliability_level,
  count(*)::integer as linked_task_count,
  count(distinct t.project_id)::integer as linked_project_count,
  array_agg(distinct t.project_id order by t.project_id) as project_ids,
  array_agg(distinct p.name order by p.name) as project_names,
  array_agg(distinct t.task_type order by t.task_type) as task_types,
  array_agg(t.id order by t.created_at,t.id) as task_ids,
  bool_or(t.linked_source_id is not null) as any_task_has_linked_source,
  bool_or(t.linked_evidence_id is not null) as any_task_has_linked_evidence,
  case
    when count(distinct t.project_id) > 1 then 'cross_project_identity_review'
    when bool_or(t.linked_source_id is not null) then 'source_linked'
    else 'single_project_candidate_review'
  end as dedup_review_status,
  min(t.created_at) as first_seen_at,
  max(t.updated_at) as last_updated_at,
  exists (select 1 from public.research_sources s where s.source_url=t.candidate_source_url) as exact_source_already_registered
from public.research_enrichment_tasks t
join public.projects p on p.id=t.project_id
where t.status='awaiting_review'
  and t.candidate_source_url is not null
group by t.candidate_source_url;

comment on view public.v_research_candidate_deduplicated is
  'Service-role-only deduplicated candidate URLs. Cross-project reuse and exact registered-source matches are flagged for review; no candidate is automatically accepted as evidence.';

revoke all on public.v_research_candidate_deduplicated from public, anon, authenticated;
grant select on public.v_research_candidate_deduplicated to service_role;
