insert into public.research_sources
  (source_name, source_type, source_url, publisher, reliability_level, retrieved_at)
values
  ('Lido DAO official documentation','official_documentation','https://docs.lido.fi/lido-dao/','Lido','high',now()),
  ('Lido official governance process','official_governance_documentation','https://lido.fi/governance','Lido','high',now())
on conflict (source_url) do update
set source_name=excluded.source_name,
    source_type=excluded.source_type,
    publisher=excluded.publisher,
    reliability_level='high',
    retrieved_at=now();

insert into public.evidence
  (project_id,source_id,claim,evidence_type,verification_status,confidence_score,analyst_notes,verified_at)
select
  p.id,
  rs.id,
  'Lido DAO governs Lido liquid-staking protocols, and Lido identifies Snapshot as its off-chain voting platform.',
  'governance_relationship',
  'verified',
  99,
  'Cross-checked two first-party Lido sources: the Lido DAO documentation describes the DAO as managing liquid-staking protocols; the official governance page explicitly identifies off-chain voting on Snapshot. Snapshot space lido-snapshot.eth is the provider-retrieved Lido space. This confirms the DAO-to-Lido protocol relationship, not a blanket mapping to unrelated third-party integrations or every individual product deployment.',
  now()
from public.projects p
join public.research_sources rs
  on rs.source_url in ('https://docs.lido.fi/lido-dao/','https://lido.fi/governance')
where p.slug='dl-lido'
  and not exists (
    select 1 from public.evidence e
    where e.project_id=p.id and e.source_id=rs.id
      and e.evidence_type='governance_relationship'
  );

update public.governance_project_mappings
set
  evidence = evidence || jsonb_build_object(
    'snapshot_space_url','https://snapshot.org/#/' || governance_space_id,
    'snapshot_api_endpoint','https://hub.snapshot.org/graphql'
  ),
  source_url='https://snapshot.org/#/' || governance_space_id,
  updated_at=now()
where provider_slug='snapshot_governance';

update public.governance_project_mappings m
set
  relationship_type='protocol_governance',
  mapping_method='official_source_confirmed',
  mapping_status='verified',
  confidence_score=0.99,
  evidence = m.evidence || jsonb_build_object(
    'official_primary_sources', jsonb_build_array(
      jsonb_build_object('publisher','Lido','url','https://docs.lido.fi/lido-dao/','supports','Lido DAO manages liquid-staking protocols and governs key protocol parameters'),
      jsonb_build_object('publisher','Lido','url','https://lido.fi/governance','supports','Official Lido governance process identifies off-chain voting on Snapshot')
    ),
    'snapshot_space_url','https://snapshot.org/#/lido-snapshot.eth',
    'verification_basis','Two first-party Lido sources plus the exact Lido Snapshot space identity from Snapshot provider data'
  ),
  source_url='https://lido.fi/governance',
  review_notes='Verified against first-party Lido DAO documentation and the official governance process page. The official governance page identifies Snapshot for off-chain voting. Scope is the Lido protocol, not unrelated product records.',
  reviewed_at=now(),
  updated_at=now()
from public.projects p
where m.provider_slug='snapshot_governance'
  and m.governance_space_id='lido-snapshot.eth'
  and p.id=m.project_id
  and p.slug='dl-lido';
