create or replace view public.v_snapshot_governance_unmapped_curated_spaces
with (security_invoker = true) as
with curated(space_id) as (
  values
    ('aavedao.eth'),('arbitrumfoundation.eth'),('moonwell-governance.eth'),
    ('cakevote.eth'),('venus-xvs.eth'),('opcollective.eth'),('morpho.eth'),
    ('sparkfi.eth'),('cow.eth'),('ethenagovernance.eth'),('etherfi-dao.eth'),
    ('uniswapgovernance.eth'),('acrossprotocol.eth'),('comp-vote.eth'),
    ('gmx.eth'),('balancer.eth'),('stgdao.eth'),('lido-snapshot.eth'),('curve.eth')
),
latest_spaces as (
  select distinct on (space_id)
    space_id, space_name, symbol, about, source_url, observed_at
  from public.snapshot_governance_space_snapshots
  where space_id in (select space_id from curated)
  order by space_id, observed_at desc
)
select s.*
from latest_spaces s
left join public.governance_project_mappings m
  on m.provider_slug = 'snapshot_governance'
 and m.governance_space_id = s.space_id
where m.id is null;

revoke all on public.v_snapshot_governance_unmapped_curated_spaces from anon, authenticated;
grant select on public.v_snapshot_governance_unmapped_curated_spaces to service_role;

comment on view public.v_snapshot_governance_unmapped_curated_spaces is
  'Curated Snapshot DAO spaces that currently have no project mapping candidate; absence of a match is not evidence of no relationship.';
