-- NEXORA performance indexes for currently unindexed foreign keys
-- REVIEW ONLY. Apply after the six security/application migrations, and only
-- after rehearsal against a fresh production restore.
-- These are additive indexes; no existing indexes or data are removed.

begin;

create index if not exists funding_investors_investor_id_idx
  on public.funding_investors(investor_id);

create index if not exists narratives_parent_narrative_id_idx
  on public.narratives(parent_narrative_id);

create index if not exists project_ecosystems_ecosystem_id_idx
  on public.project_ecosystems(ecosystem_id);

create index if not exists project_founders_founder_id_idx
  on public.project_founders(founder_id);

create index if not exists project_metrics_snapshots_provider_id_idx
  on public.project_metrics_snapshots(provider_id);

create index if not exists project_metrics_snapshots_token_id_idx
  on public.project_metrics_snapshots(token_id);

create index if not exists project_updates_source_id_idx
  on public.project_updates(source_id);

create index if not exists token_unlocks_source_id_idx
  on public.token_unlocks(source_id);

commit;

-- Verification: this query should return eight rows, all with index_exists=true.
select *
from (values
  ('funding_investors','investor_id','funding_investors_investor_id_idx'),
  ('narratives','parent_narrative_id','narratives_parent_narrative_id_idx'),
  ('project_ecosystems','ecosystem_id','project_ecosystems_ecosystem_id_idx'),
  ('project_founders','founder_id','project_founders_founder_id_idx'),
  ('project_metrics_snapshots','provider_id','project_metrics_snapshots_provider_id_idx'),
  ('project_metrics_snapshots','token_id','project_metrics_snapshots_token_id_idx'),
  ('project_updates','source_id','project_updates_source_id_idx'),
  ('token_unlocks','source_id','token_unlocks_source_id_idx')
) expected(table_name,column_name,index_name)
cross join lateral (
  select exists (
    select 1 from pg_indexes i
    where i.schemaname='public'
      and i.tablename=expected.table_name
      and i.indexname=expected.index_name
  ) as index_exists
) check_result
order by table_name,index_name;
