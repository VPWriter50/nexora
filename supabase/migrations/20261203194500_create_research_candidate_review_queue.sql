-- Private, read-only candidate review surface for NEXORA research operations.
-- Candidate URLs remain leads until a reviewer validates identity, provenance and content.

create index if not exists idx_research_enrichment_tasks_candidate_review
  on public.research_enrichment_tasks (priority, updated_at desc)
  where status = 'awaiting_review' and candidate_source_url is not null;

create or replace view public.v_research_candidate_review_queue
with (security_invoker = true)
as
with candidate_rows as (
  select
    t.id as task_id,
    t.project_id,
    p.name as project_name,
    p.slug as project_slug,
    p.website_url as project_website_url,
    p.github_url as project_github_url,
    t.task_key,
    t.task_type,
    t.task_title,
    t.priority,
    t.status,
    t.candidate_source_url,
    t.candidate_source_title,
    t.candidate_source_type,
    t.candidate_publisher,
    t.candidate_published_at,
    t.candidate_reliability_level,
    t.reviewer_notes,
    t.linked_source_id,
    t.linked_evidence_id,
    t.created_at,
    t.updated_at,
    lower(split_part(split_part(regexp_replace(coalesce(t.candidate_source_url, ''), '^https?://', '', 'i'), '/', 1), '?', 1)) as candidate_host,
    lower(split_part(split_part(regexp_replace(coalesce(p.website_url, ''), '^https?://', '', 'i'), '/', 1), '?', 1)) as project_website_host,
    count(*) over (partition by t.candidate_source_url) as candidate_url_task_count,
    exists (
      select 1 from public.research_sources s
      where s.source_url = t.candidate_source_url
    ) as exact_source_already_registered
  from public.research_enrichment_tasks t
  join public.projects p on p.id = t.project_id
  where t.status = 'awaiting_review'
    and t.candidate_source_url is not null
)
select
  c.*,
  (c.project_website_host <> '' and c.candidate_host = c.project_website_host) as matches_project_website_host,
  case
    when c.linked_source_id is not null then 'source_linked'
    when c.exact_source_already_registered then 'source_already_registered'
    when c.candidate_reliability_level is null or c.candidate_reliability_level = 'unassessed' then 'needs_source_assessment'
    else 'needs_human_identity_and_content_review'
  end as review_stage,
  case
    when c.candidate_url_task_count > 1 then 'duplicate_candidate_url_check'
    when c.candidate_host = c.project_website_host and c.project_website_host <> '' then 'same_domain_as_project_website'
    else 'independent_domain_or_unmatched'
  end as review_hint
from candidate_rows c;

comment on view public.v_research_candidate_review_queue is
  'Service-role-only review queue. Candidate URLs are unverified leads and must not be treated as confirmed sources or evidence.';

revoke all on public.v_research_candidate_review_queue from public, anon, authenticated;
grant select on public.v_research_candidate_review_queue to service_role;
