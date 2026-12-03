create table if not exists public.research_enrichment_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  task_key text not null,
  task_title text not null,
  task_type text not null check (task_type in ('official_website','github_repository','technical_documentation','primary_evidence','high_reliability_source','independent_corroboration','claim_verification','funding_research','founder_research','other')),
  priority text not null default 'medium' check (priority in ('high','medium','maintenance')),
  status text not null default 'queued' check (status in ('queued','researching','awaiting_review','completed','blocked','dismissed')),
  candidate_source_url text,
  candidate_source_title text,
  candidate_source_type text,
  candidate_publisher text,
  candidate_published_at timestamptz,
  candidate_reliability_level text check (candidate_reliability_level is null or candidate_reliability_level in ('high','medium','low','unassessed')),
  reviewer_notes text,
  linked_source_id uuid references public.research_sources(id) on delete set null,
  linked_evidence_id uuid references public.evidence(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(project_id, task_key),
  check (candidate_source_url is null or candidate_source_url ~* '^https?://')
);
create index if not exists idx_research_enrichment_tasks_queue on public.research_enrichment_tasks(priority,status,created_at);
create index if not exists idx_research_enrichment_tasks_project on public.research_enrichment_tasks(project_id,status);
alter table public.research_enrichment_tasks enable row level security;
revoke all on public.research_enrichment_tasks from public,anon,authenticated;
grant all on public.research_enrichment_tasks to service_role;

create or replace function public.set_research_enrichment_task_updated_at()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
 new.updated_at=now();
 if new.status='completed' and old.status is distinct from 'completed' then new.completed_at=now();
 elsif new.status<>'completed' then new.completed_at=null;
 end if;
 return new;
end;
$$;
revoke all on function public.set_research_enrichment_task_updated_at() from public,anon,authenticated;
grant execute on function public.set_research_enrichment_task_updated_at() to service_role;
drop trigger if exists trg_research_enrichment_task_updated_at on public.research_enrichment_tasks;
create trigger trg_research_enrichment_task_updated_at before update on public.research_enrichment_tasks
for each row execute function public.set_research_enrichment_task_updated_at();

create or replace view public.v_research_enrichment_task_board with (security_invoker=true) as
select t.id as task_id,t.project_id,p.name as project_name,p.slug,p.sector,t.task_type,t.task_title,t.priority,t.status,
 t.candidate_source_url,t.candidate_source_title,t.candidate_source_type,t.candidate_publisher,
 t.candidate_published_at,t.candidate_reliability_level,t.reviewer_notes,t.linked_source_id,t.linked_evidence_id,
 t.created_at,t.updated_at,t.completed_at
from public.research_enrichment_tasks t join public.projects p on p.id=t.project_id;
revoke all on public.v_research_enrichment_task_board from public,anon,authenticated;
grant select on public.v_research_enrichment_task_board to service_role;

insert into public.research_enrichment_tasks(project_id,task_key,task_title,task_type,priority)
select q.project_id,md5(q.project_id::text||'|'||a.task_title),a.task_title,a.task_type,q.queue_priority
from public.v_research_enrichment_queue q
cross join lateral (values
 ('Locate and verify the official project website','official_website','missing_website'=any(q.research_gaps)),
 ('Check for an official GitHub or code repository','github_repository','missing_github_repository'=any(q.research_gaps)),
 ('Find official technical documentation or a whitepaper','technical_documentation','missing_whitepaper_or_docs'=any(q.research_gaps)),
 ('Collect primary-source evidence for core project claims','primary_evidence',q.evidence_count=0),
 ('Obtain and review at least one high-reliability source','high_reliability_source','no_high_reliability_evidence'=any(q.research_gaps)),
 ('Seek independent corroboration from a second source','independent_corroboration',q.distinct_source_count<2),
 ('Review unverified claims and record verification outcomes','claim_verification','contains_unverified_evidence'=any(q.research_gaps)),
 ('Check official disclosures and credible reporting for funding history','funding_research','funding_not_recorded'=any(q.research_gaps)),
 ('Identify founders only from reliable public sources','founder_research','founder_profiles_not_recorded'=any(q.research_gaps))
) a(task_title,task_type,needed)
where a.needed
on conflict(project_id,task_key) do nothing;