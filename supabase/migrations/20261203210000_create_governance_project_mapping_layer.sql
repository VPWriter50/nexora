create table if not exists public.governance_project_mappings (
  id uuid primary key default gen_random_uuid(),
  provider_slug text not null check (provider_slug in ('snapshot_governance','tally_governance')),
  governance_space_id text not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  relationship_type text not null default 'governance_scope_candidate'
    check (relationship_type in ('governance_scope_candidate','protocol_governance','product_governance','ecosystem_governance')),
  mapping_method text not null
    check (mapping_method in ('exact_normalized_name','brand_name_overlap','official_source_confirmed','manual_research')),
  mapping_status text not null default 'proposed'
    check (mapping_status in ('proposed','verified','rejected')),
  confidence_score numeric not null default 0.50
    check (confidence_score >= 0 and confidence_score <= 1),
  evidence jsonb not null default '{}'::jsonb,
  source_url text,
  review_notes text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_slug, governance_space_id, project_id)
);

alter table public.governance_project_mappings enable row level security;
revoke all on public.governance_project_mappings from anon, authenticated;
grant select, insert, update, delete on public.governance_project_mappings to service_role;

create index if not exists idx_governance_project_mappings_space
  on public.governance_project_mappings(provider_slug, governance_space_id, mapping_status);
create index if not exists idx_governance_project_mappings_project
  on public.governance_project_mappings(project_id, mapping_status);

with aliases(space_id, brand_key) as (
  values
    ('aavedao.eth','aave'),
    ('arbitrumfoundation.eth','arbitrum'),
    ('moonwell-governance.eth','moonwell'),
    ('cakevote.eth','pancakeswap'),
    ('venus-xvs.eth','venus'),
    ('opcollective.eth','optimism'),
    ('morpho.eth','morpho'),
    ('sparkfi.eth','spark'),
    ('cow.eth','cow'),
    ('ethenagovernance.eth','ethena'),
    ('etherfi-dao.eth','ether.fi'),
    ('uniswapgovernance.eth','uniswap'),
    ('acrossprotocol.eth','across'),
    ('comp-vote.eth','compound'),
    ('gmx.eth','gmx'),
    ('balancer.eth','balancer'),
    ('stgdao.eth','stargate'),
    ('lido-snapshot.eth','lido'),
    ('curve.eth','curve')
),
latest_spaces as (
  select distinct on (space_id)
    space_id, space_name, symbol, about, raw_payload, source_url
  from public.snapshot_governance_space_snapshots
  where space_id in (select space_id from aliases)
  order by space_id, observed_at desc
),
candidates as (
  select
    s.space_id,
    s.space_name,
    s.symbol,
    s.about,
    s.source_url as snapshot_source_url,
    p.id as project_id,
    p.name as project_name,
    p.slug as project_slug,
    p.website_url,
    case
      when regexp_replace(lower(s.space_name), '[^a-z0-9]', '', 'g')
         = regexp_replace(lower(p.name), '[^a-z0-9]', '', 'g')
      then 'exact_normalized_name'
      else 'brand_name_overlap'
    end as mapping_method,
    case
      when regexp_replace(lower(s.space_name), '[^a-z0-9]', '', 'g')
         = regexp_replace(lower(p.name), '[^a-z0-9]', '', 'g')
      then 0.95::numeric
      else 0.55::numeric
    end as confidence_score,
    a.brand_key
  from latest_spaces s
  join aliases a using (space_id)
  join public.projects p
    on lower(p.name) like '%' || a.brand_key || '%'
   and p.slug not like 'gh-%'
)
insert into public.governance_project_mappings (
  provider_slug, governance_space_id, project_id, relationship_type,
  mapping_method, mapping_status, confidence_score, evidence, source_url, review_notes
)
select
  'snapshot_governance',
  c.space_id,
  c.project_id,
  'governance_scope_candidate',
  c.mapping_method,
  'proposed',
  c.confidence_score,
  jsonb_build_object(
    'snapshot_space_name', c.space_name,
    'snapshot_space_symbol', c.symbol,
    'snapshot_space_about', c.about,
    'project_name', c.project_name,
    'project_slug', c.project_slug,
    'project_website_url', c.website_url,
    'brand_key_used_for_candidate_generation', c.brand_key,
    'candidate_generation_rule', case
      when c.mapping_method = 'exact_normalized_name'
      then 'normalized exact name match'
      else 'project name contains governance space brand key; candidate only'
    end,
    'verification_required', true
  ),
  coalesce(c.snapshot_source_url, 'https://snapshot.org/#/' || c.space_id),
  case
    when c.mapping_method = 'exact_normalized_name'
    then 'Strong name match, but remains proposed until an official governance source confirms this project-level relationship.'
    else 'Brand-name overlap only. DAO governance may apply to a broader protocol or ecosystem, not this individual product record. Human verification required.'
  end
from candidates c
on conflict (provider_slug, governance_space_id, project_id) do nothing;

create or replace view public.v_snapshot_governance_mapping_review_queue
with (security_invoker = true) as
with latest_spaces as (
  select distinct on (space_id) space_id, space_name, symbol, about, source_url, observed_at
  from public.snapshot_governance_space_snapshots
  order by space_id, observed_at desc
),
latest_proposals as (
  select distinct on (proposal_id)
    proposal_id, space_id, proposal_state, vote_count, title, observed_at
  from public.snapshot_governance_proposal_snapshots
  order by proposal_id, observed_at desc
),
proposal_counts as (
  select space_id, count(*) as tracked_proposals,
    count(*) filter (where proposal_state = 'active') as active_proposals
  from latest_proposals group by space_id
),
vote_counts as (
  select space_id, count(*) as captured_vote_records,
    count(distinct proposal_id) as proposals_with_vote_records,
    max(source_created_at) as latest_vote_at
  from public.snapshot_governance_vote_snapshots group by space_id
)
select
  m.id as mapping_id,
  m.provider_slug,
  m.governance_space_id,
  s.space_name,
  s.symbol as governance_symbol,
  m.project_id,
  p.name as project_name,
  p.slug as project_slug,
  p.website_url,
  m.relationship_type,
  m.mapping_method,
  m.mapping_status,
  m.confidence_score,
  m.evidence,
  m.source_url,
  m.review_notes,
  coalesce(pc.tracked_proposals,0) as tracked_proposals,
  coalesce(pc.active_proposals,0) as active_proposals,
  coalesce(vc.captured_vote_records,0) as captured_vote_records,
  coalesce(vc.proposals_with_vote_records,0) as proposals_with_vote_records,
  vc.latest_vote_at,
  m.created_at,
  m.updated_at
from public.governance_project_mappings m
join public.projects p on p.id = m.project_id
left join latest_spaces s on s.space_id = m.governance_space_id
left join proposal_counts pc on pc.space_id = m.governance_space_id
left join vote_counts vc on vc.space_id = m.governance_space_id;

revoke all on public.v_snapshot_governance_mapping_review_queue from anon, authenticated;
grant select on public.v_snapshot_governance_mapping_review_queue to service_role;

create or replace view public.v_snapshot_governance_project_activity
with (security_invoker = true) as
select
  m.project_id,
  p.name as project_name,
  p.slug as project_slug,
  m.provider_slug,
  m.governance_space_id,
  s.space_name,
  m.relationship_type,
  m.mapping_method,
  m.confidence_score as mapping_confidence,
  count(distinct ps.proposal_id) as tracked_proposals,
  count(distinct ps.proposal_id) filter (where ps.proposal_state = 'active') as active_proposals,
  count(distinct v.vote_id) as captured_vote_records,
  count(distinct v.voter) as distinct_voters,
  max(v.source_created_at) as latest_vote_at,
  max(ps.observed_at) as latest_proposal_observed_at
from public.governance_project_mappings m
join public.projects p on p.id = m.project_id
left join lateral (
  select distinct on (space_id) space_id, space_name
  from public.snapshot_governance_space_snapshots
  where space_id = m.governance_space_id
  order by space_id, observed_at desc
) s on true
left join (
  select distinct on (proposal_id) proposal_id, space_id, proposal_state, observed_at
  from public.snapshot_governance_proposal_snapshots
  order by proposal_id, observed_at desc
) ps on ps.space_id = m.governance_space_id
left join public.snapshot_governance_vote_snapshots v
  on v.space_id = m.governance_space_id
 and (ps.proposal_id is null or v.proposal_id = ps.proposal_id)
where m.provider_slug = 'snapshot_governance'
  and m.mapping_status = 'verified'
group by m.project_id,p.name,p.slug,m.provider_slug,m.governance_space_id,
  s.space_name,m.relationship_type,m.mapping_method,m.confidence_score;

revoke all on public.v_snapshot_governance_project_activity from anon, authenticated;
grant select on public.v_snapshot_governance_project_activity to service_role;

comment on table public.governance_project_mappings is
  'Evidence-backed but review-gated mappings between governance spaces and NEXORA project records. Proposed mappings never feed verified project activity until manually verified.';
comment on view public.v_snapshot_governance_mapping_review_queue is
  'Service-role-only review queue with candidate mapping evidence and associated proposal/vote coverage.';
comment on view public.v_snapshot_governance_project_activity is
  'Service-role-only governance activity aggregated onto projects only after mapping_status is verified.';
