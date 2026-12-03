create or replace view public.v_project_research_quality
with (security_invoker = true)
as
with evidence as (
  select project_id,
    count(*)::bigint as evidence_count,
    count(*) filter (where verification_status = 'verified')::bigint as verified_evidence_count,
    count(*) filter (where verification_status is distinct from 'verified')::bigint as not_verified_evidence_count,
    count(distinct source_id)::bigint as distinct_source_count,
    count(*) filter (where lower(coalesce(reliability_level,'')) = 'high')::bigint as high_reliability_evidence_count,
    count(*) filter (where lower(coalesce(reliability_level,'')) = 'medium')::bigint as medium_reliability_evidence_count,
    max(retrieved_at) as latest_source_retrieved_at,
    max(created_at) as latest_evidence_created_at
  from public.v_research_project_evidence group by project_id
),
funding as (
  select project_id,count(*)::bigint as funding_round_count
  from public.v_research_project_funding group by project_id
),
founders as (
  select project_id,count(distinct founder_id)::bigint as founder_count
  from public.v_research_project_founders group by project_id
)
select p.id as project_id,p.name as project_name,p.slug,p.sector,p.sub_sector,
  p.project_stage,p.status,p.confidence_level,p.risk_level,p.website_url,p.github_url,p.whitepaper_url,
  (p.website_url is not null) as has_website,(p.github_url is not null) as has_github,
  (p.whitepaper_url is not null) as has_whitepaper,
  coalesce(e.evidence_count,0) as evidence_count,
  coalesce(e.verified_evidence_count,0) as verified_evidence_count,
  coalesce(e.not_verified_evidence_count,0) as not_verified_evidence_count,
  coalesce(e.distinct_source_count,0) as distinct_source_count,
  coalesce(e.high_reliability_evidence_count,0) as high_reliability_evidence_count,
  coalesce(e.medium_reliability_evidence_count,0) as medium_reliability_evidence_count,
  e.latest_source_retrieved_at,e.latest_evidence_created_at,
  coalesce(f.funding_round_count,0) as funding_round_count,
  coalesce(fd.founder_count,0) as founder_count,
  array_remove(array[
    case when p.website_url is null then 'missing_website' end,
    case when p.github_url is null then 'missing_github_repository' end,
    case when p.whitepaper_url is null then 'missing_whitepaper_or_docs' end,
    case when coalesce(e.evidence_count,0)=0 then 'no_linked_evidence' end,
    case when coalesce(e.high_reliability_evidence_count,0)=0 then 'no_high_reliability_evidence' end,
    case when coalesce(e.not_verified_evidence_count,0)>0 then 'contains_unverified_evidence' end,
    case when coalesce(f.funding_round_count,0)=0 then 'funding_not_recorded' end,
    case when coalesce(fd.founder_count,0)=0 then 'founder_profiles_not_recorded' end
  ],null) as research_gaps,
  case when coalesce(e.evidence_count,0)=0 then 'needs_evidence'
    when coalesce(e.high_reliability_evidence_count,0)=0 then 'needs_primary_source_review'
    when coalesce(e.not_verified_evidence_count,0)>0 then 'needs_verification'
    else 'evidence_backed' end as evidence_quality_status
from public.projects p
left join evidence e on e.project_id=p.id
left join funding f on f.project_id=p.id
left join founders fd on fd.project_id=p.id;

comment on view public.v_project_research_quality is
'Backend-only project research completeness view. Missing funding or founder records mean not recorded in NEXORA, not that no funding or founders exist. High-reliability source classification follows the source registry and is not itself proof of truth.';

revoke all on public.v_project_research_quality from public, anon, authenticated;
grant select on public.v_project_research_quality to service_role;