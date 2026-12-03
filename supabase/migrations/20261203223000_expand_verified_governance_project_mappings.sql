-- Evidence-backed governance mapping expansion.
-- Reproducible/idempotent: canonical parent entities, official sources/evidence,
-- verified mappings, and explicit rejection of product-level/unsupported candidates.
begin;

with project_seed(name,slug,description,website_url,sector,sub_sector) as (
 values
 ('Arbitrum One','arbitrum-one','Ethereum Layer 2 rollup network. ArbitrumDAO governs core Arbitrum One and Nova contracts, chain parameters, governance contracts and treasury; its process includes off-chain Snapshot temperature checks before formal onchain votes.','https://arbitrum.io/','Infrastructure','Layer 2 / rollup ecosystem'),
 ('Uniswap Protocol','uniswap-protocol','Decentralized exchange protocol governed by UNI holders; governance controls protocol upgrades, treasury allocations and fee activation. Snapshot is used for off-chain temperature checks before onchain governance.','https://uniswap.org/','DeFi','DEX / AMM protocol'),
 ('Morpho Protocol','morpho-protocol','Decentralized lending protocol family governed by MORPHO token holders; governance scope includes token treasury, fee switch, market parameter whitelists and protocol governance addresses.','https://morpho.org/','DeFi','Lending protocol'),
 ('PancakeSwap Protocol','pancakeswap-protocol','Decentralized exchange and DeFi protocol governed by CAKE holders through its protocol voting process; includes AMM deployments and related ecosystem products.','https://pancakeswap.finance/','DeFi','DEX / AMM protocol')
)
insert into public.projects(name,slug,description,website_url,sector,sub_sector,project_stage,status,risk_level,confidence_level)
select name,slug,description,website_url,sector,sub_sector,'operational','researching','unassessed','verified' from project_seed
on conflict(slug) do update set name=excluded.name,description=excluded.description,website_url=excluded.website_url,sector=excluded.sector,sub_sector=excluded.sub_sector,confidence_level='verified',updated_at=now();

with source_seed(source_name,source_type,source_url,publisher) as (
 values
 ('ArbitrumDAO official governance FAQs','official_documentation','https://docs.arbitrum.foundation/dao-faqs','Arbitrum Foundation'),
 ('Uniswap official governance process','official_documentation','https://developers.uniswap.org/docs/ecosystem/governance/governance-process','Uniswap'),
 ('Morpho official governance organization documentation','official_documentation','https://docs.morpho.org/learn/governance/organization/','Morpho'),
 ('PancakeSwap official protocol voting documentation','official_documentation','https://docs.pancakeswap.finance/protocol/voting','PancakeSwap')
)
insert into public.research_sources(source_name,source_type,source_url,publisher,reliability_level)
select source_name,source_type,source_url,publisher,'high' from source_seed
on conflict(source_url) do update set source_name=excluded.source_name,source_type=excluded.source_type,publisher=excluded.publisher,reliability_level='high';

with evidence_seed(project_slug,source_url,claim,confidence_score,analyst_notes) as (
 values
 ('arbitrum-one','https://docs.arbitrum.foundation/dao-faqs','ArbitrumDAO governs the Arbitrum Foundation and DAO-governed Arbitrum chains; its official process includes off-chain Snapshot temperature checks followed by onchain voting for supported proposals.',99,'Mapping is to Arbitrum One parent network, not the Arbitrum Bridge application. Official docs describe DAO authority over Arbitrum One and Nova chain contracts and parameters.'),
 ('uniswap-protocol','https://developers.uniswap.org/docs/ecosystem/governance/governance-process','UNI holders govern the Uniswap protocol; its official governance process uses Snapshot for off-chain temperature checks before final onchain votes.',99,'Mapping is to the parent Uniswap Protocol, not individual V2/V3/V4 deployments.'),
 ('morpho-protocol','https://docs.morpho.org/learn/governance/organization/','Morpho Protocol governance is exercised by MORPHO token holders; official documentation explicitly identifies snapshot.org/morpho.eth as the voting interface and describes governance powers over the token, fee switch and market parameters.',99,'Mapped to parent Morpho Protocol, not only Morpho Blue or Morpho Midnight.'),
 ('pancakeswap-protocol','https://docs.pancakeswap.finance/protocol/voting','PancakeSwap protocol governance gives CAKE holders voting rights over protocol development and core proposals; its official voting documentation describes Snapshot-based proposal thresholds and voting mechanics.',97,'Mapped to the parent PancakeSwap Protocol, not separate AMM version records. Governance page updated May 2025; recheck before relying on specific voting thresholds.')
)
insert into public.evidence(project_id,source_id,claim,evidence_type,verification_status,confidence_score,analyst_notes,verified_at)
select p.id,s.id,e.claim,'governance_relationship','verified',e.confidence_score,e.analyst_notes,now()
from evidence_seed e join public.projects p on p.slug=e.project_slug join public.research_sources s on s.source_url=e.source_url
where not exists(select 1 from public.evidence x where x.project_id=p.id and x.source_id=s.id and x.evidence_type='governance_relationship');

with mapping_seed(space_id,project_slug,relationship_type,confidence,source_url,evidence_json,notes) as (
 values
 ('arbitrumfoundation.eth','arbitrum-one','ecosystem_governance',0.99,'https://docs.arbitrum.foundation/dao-faqs',
  '{"official_governance_faq":"https://docs.arbitrum.foundation/dao-faqs","official_dao_overview":"https://docs.arbitrum.foundation/concepts/arbitrum-dao","snapshot_space":"https://snapshot.org/#/arbitrumfoundation.eth","scope":"ArbitrumDAO chain and ecosystem governance; not bridge product governance"}'::jsonb,
  'Official docs confirm ArbitrumDAO governance scope and Snapshot temperature checks; corrected candidate away from the bridge product to Arbitrum One parent.'),
 ('uniswapgovernance.eth','uniswap-protocol','protocol_governance',0.99,'https://developers.uniswap.org/docs/ecosystem/governance/governance-process',
  '{"official_governance_process":"https://developers.uniswap.org/docs/ecosystem/governance/governance-process","official_governance_overview":"https://developers.uniswap.org/docs/ecosystem/governance/overview","snapshot_space":"https://snapshot.org/#/uniswapgovernance.eth","scope":"Uniswap Protocol governance; parent entity includes V2/V3/V4 deployment family"}'::jsonb,
  'Official 2026 Uniswap governance process explicitly names Snapshot for temperature checks; mapped to parent protocol, not three deployment records.'),
 ('morpho.eth','morpho-protocol','protocol_governance',0.99,'https://docs.morpho.org/learn/governance/organization/',
  '{"official_governance_docs":"https://docs.morpho.org/learn/governance/organization/","snapshot_space":"https://snapshot.org/#/morpho.eth","scope":"Morpho Protocol parent governance; includes Blue and Midnight markets within documented governance scope"}'::jsonb,
  'Official Morpho docs explicitly identify Snapshot interface and governance scope; parent protocol mapping avoids choosing a single product.'),
 ('cakevote.eth','pancakeswap-protocol','protocol_governance',0.97,'https://docs.pancakeswap.finance/protocol/voting',
  '{"official_voting_docs":"https://docs.pancakeswap.finance/protocol/voting","snapshot_space":"https://snapshot.org/#/cakevote.eth","scope":"PancakeSwap protocol governance; parent entity includes AMM versions"}'::jsonb,
  'Official PancakeSwap voting documentation identifies Snapshot proposal mechanics; mapped to parent protocol instead of separate AMM versions.')
)
insert into public.governance_project_mappings(provider_slug,governance_space_id,project_id,relationship_type,mapping_method,mapping_status,confidence_score,evidence,source_url,review_notes,reviewed_at)
select 'snapshot_governance',m.space_id,p.id,m.relationship_type,'official_source_confirmed','verified',m.confidence,m.evidence_json,m.source_url,m.notes,now()
from mapping_seed m join public.projects p on p.slug=m.project_slug
on conflict(provider_slug,governance_space_id,project_id) do update set relationship_type=excluded.relationship_type,mapping_method='official_source_confirmed',mapping_status='verified',confidence_score=excluded.confidence_score,evidence=excluded.evidence,source_url=excluded.source_url,review_notes=excluded.review_notes,reviewed_at=now(),updated_at=now();

update public.governance_project_mappings m set mapping_status='rejected',review_notes=case
 when m.governance_space_id='aavedao.eth' then 'Rejected product-level duplicate: Aave DAO relationship is represented by the verified parent Aave Protocol mapping; Horizon/V2/V3/V4 are not separately mapped.'
 when m.governance_space_id='sparkfi.eth' then 'Rejected product-level duplicate: Spark governance is represented by the verified parent Spark Protocol mapping; Savings, SparkLend and Liquidity Layer are not separate DAO entities.'
 when m.governance_space_id='arbitrumfoundation.eth' then 'Rejected incorrect product scope: ArbitrumDAO governance is mapped to Arbitrum One parent network, not the Arbitrum Bridge application.'
 when m.governance_space_id='uniswapgovernance.eth' then 'Rejected product-level duplicates: Uniswap governance is represented by the verified parent Uniswap Protocol mapping, not separate V2/V3/V4 deployments.'
 when m.governance_space_id='morpho.eth' then 'Rejected product-level duplicate: Morpho governance is represented by the verified parent Morpho Protocol mapping, not only Morpho Blue or Midnight.'
 when m.governance_space_id='curve.eth' then 'Rejected as a Snapshot relationship: official Curve documentation describes protocol governance through its Aragon DAO voting contracts; no official evidence that this Snapshot space is the protocol governance channel.'
 when m.governance_space_id='ethenagovernance.eth' then 'Rejected as DAO/Snapshot mapping: current governance disclosure states Ethena has no DAO entity or onchain DAO wrapper; ENA governance is committee-based and no official link to this Snapshot space was established.'
 when m.governance_space_id='gmx.eth' then 'Rejected as current Snapshot mapping: current GMX docs describe GMX_DAO token, ProtocolGovernor and onchain voting; no official evidence that this Snapshot space governs the current protocol.'
 when m.governance_space_id='venus-xvs.eth' then 'Rejected as current Snapshot mapping: current Venus docs describe VIP governance through Governor and omnichain governance contracts; no official evidence that this Snapshot space is the current protocol voting venue.'
 when m.governance_space_id='comp-vote.eth' then 'Rejected as current Snapshot mapping: official Compound docs describe COMP governance through Governor Bravo and Timelock onchain; no official evidence that this Snapshot space is the current governance interface.'
 else m.review_notes end,
 reviewed_at=now(),updated_at=now()
from public.projects p where p.id=m.project_id and m.provider_slug='snapshot_governance' and m.mapping_status='proposed' and (
 (m.governance_space_id='aavedao.eth' and p.slug in ('dl-aave-horizon-rwa','dl-aave-v2','dl-aave-v3','dl-aave-v4')) or
 (m.governance_space_id='sparkfi.eth' and p.slug in ('dl-spark-liquidity-layer','dl-spark-savings','dl-sparklend')) or
 (m.governance_space_id='arbitrumfoundation.eth' and p.slug='dl-arbitrum-bridge') or
 (m.governance_space_id='uniswapgovernance.eth' and p.slug in ('dl-uniswap-v2','dl-uniswap-v3','dl-uniswap-v4')) or
 (m.governance_space_id='morpho.eth' and p.slug in ('dl-morpho-blue','dl-morpho-midnight')) or
 (m.governance_space_id='curve.eth' and p.slug in ('dl-curve-dex','dl-curve-llamalend')) or
 (m.governance_space_id='ethenagovernance.eth' and p.slug in ('dl-ethena-usde','dl-ethena-usdtb')) or
 (m.governance_space_id='gmx.eth' and p.slug='dl-gmx-evm') or
 (m.governance_space_id='venus-xvs.eth' and p.slug='dl-venus-core-pool') or
 (m.governance_space_id='comp-vote.eth' and p.slug in ('dl-compound-v2','dl-compound-v3'))
);

update public.governance_project_mappings m set mapping_status='rejected',review_notes=case
 when m.governance_space_id='cakevote.eth' then 'Rejected product-level duplicates: official PancakeSwap documentation describes protocol-wide CAKE voting; the verified parent PancakeSwap Protocol mapping is canonical, not separate AMM versions.'
 when m.governance_space_id='etherfi-dao.eth' then 'Rejected as Snapshot governance mapping: official ether.fi governance page confirms staked ETHFI governance and proposal voting but does not identify this Snapshot space as its governance platform. Product-level Liquid/Stake records are not DAO entities; require direct official confirmation before creating a parent mapping.'
 when m.governance_space_id='stgdao.eth' then 'Rejected as obsolete DAO mapping: Stargate DAO governance was dissolved following the 2025 LayerZero acquisition; Stargate continues as a protocol but the old STG/veSTG Snapshot DAO is no longer its governing body.'
 when m.governance_space_id='ethenagovernance.eth' then 'Rejected as Snapshot governance mapping: current Ethena governance operates through its official governance forum and risk-committee processes; no official evidence establishes this Snapshot space as the governing venue. Product records are not separate governance entities.'
 when m.governance_space_id='opcollective.eth' then 'Rejected incorrect product scope: Optimism Collective governance is not governance of the Optimism Bridge application. Current Collective governance uses its official forum and governance portal; this Snapshot space is not established by first-party documentation as the canonical protocol voting venue.'
 else m.review_notes end,reviewed_at=now(),updated_at=now()
from public.projects p where p.id=m.project_id and m.provider_slug='snapshot_governance' and m.mapping_status='proposed' and (
 (m.governance_space_id='cakevote.eth' and p.slug in ('dl-pancakeswap-amm','dl-pancakeswap-amm-v3')) or
 (m.governance_space_id='etherfi-dao.eth' and p.slug in ('dl-ether-fi-liquid','dl-ether-fi-stake')) or
 (m.governance_space_id='stgdao.eth' and p.slug='dl-stargate-v2') or
 (m.governance_space_id='ethenagovernance.eth' and p.slug in ('dl-ethena-usde','dl-ethena-usdtb')) or
 (m.governance_space_id='opcollective.eth' and p.slug='dl-optimism-bridge')
);

-- Verification gates: all four parent mappings must be verified with first-party sources.
do $$ begin
 if (select count(*) from public.governance_project_mappings m join public.projects p on p.id=m.project_id where m.provider_slug='snapshot_governance' and m.mapping_status='verified' and ((m.governance_space_id='arbitrumfoundation.eth' and p.slug='arbitrum-one') or (m.governance_space_id='uniswapgovernance.eth' and p.slug='uniswap-protocol') or (m.governance_space_id='morpho.eth' and p.slug='morpho-protocol') or (m.governance_space_id='cakevote.eth' and p.slug='pancakeswap-protocol'))) <> 4 then raise exception 'Governance mapping verification failed'; end if;
 if exists(select 1 from public.governance_project_mappings where provider_slug='snapshot_governance' and mapping_status='verified' and mapping_method<>'official_source_confirmed') then raise exception 'Unverified method present in verified mapping set'; end if;
end $$;

select mapping_status,count(*) as mapping_rows,count(distinct governance_space_id) as spaces
from public.governance_project_mappings where provider_slug='snapshot_governance'
group by mapping_status order by mapping_status;
commit;
