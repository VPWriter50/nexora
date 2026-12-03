create or replace view public.v_research_enrichment_queue
with (security_invoker = true)
as
select
  q.project_id, q.project_name, q.slug, q.sector, q.sub_sector, q.project_stage,
  q.status, q.confidence_level, q.website_url, q.github_url, q.whitepaper_url,
  q.evidence_count, q.verified_evidence_count, q.not_verified_evidence_count,
  q.distinct_source_count, q.high_reliability_evidence_count,
  q.medium_reliability_evidence_count, q.funding_round_count, q.founder_count,
  q.latest_source_retrieved_at, q.latest_evidence_created_at, q.research_gaps,
  q.evidence_quality_status,
  (case when q.evidence_count=0 then 35 else 0 end +
   case when q.high_reliability_evidence_count=0 then 25 else 0 end +
   case when q.distinct_source_count<2 then 15 else 0 end +
   case when not q.has_website then 10 else 0 end +
   case when not q.has_github then 5 else 0 end +
   case when not q.has_whitepaper then 5 else 0 end +
   case when q.not_verified_evidence_count>0 then 5 else 0 end)::integer as research_priority_score,
  array_remove(array[
    case when not q.has_website then 'Locate and verify the official project website' end,
    case when not q.has_github then 'Check for an official GitHub or code repository' end,
    case when not q.has_whitepaper then 'Find official technical documentation or a whitepaper' end,
    case when q.evidence_count=0 then 'Collect primary-source evidence for core project claims' end,
    case when q.high_reliability_evidence_count=0 then 'Obtain and review at least one high-reliability source' end,
    case when q.distinct_source_count<2 then 'Seek independent corroboration from a second source' end,
    case when q.not_verified_evidence_count>0 then 'Review unverified claims and record verification outcomes' end,
    case when q.funding_round_count=0 then 'Check official disclosures and credible reporting for funding history; absence in NEXORA is not proof of no funding' end,
    case when q.founder_count=0 then 'Identify founders only from reliable public sources; absence in NEXORA is not proof of no founders' end
  ],null) as recommended_research_actions,
  case when q.evidence_count=0 or q.high_reliability_evidence_count=0 then 'high'
       when q.distinct_source_count<2 or q.not_verified_evidence_count>0 then 'medium'
       else 'maintenance' end as queue_priority
from public.v_project_research_quality q;
comment on view public.v_research_enrichment_queue is
'Backend-only project research work queue. Priority is an operational triage heuristic, not a project quality or investment score. Missing funding/founder records mean not recorded in NEXORA, not that none exist.';
revoke all on public.v_research_enrichment_queue from public, anon, authenticated;
grant select on public.v_research_enrichment_queue to service_role;