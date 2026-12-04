create index if not exists idx_blockscout_chain_stats_provider_id
  on public.blockscout_chain_stats_snapshots(provider_id);
create index if not exists idx_cosmos_chain_registry_provider_id
  on public.cosmos_chain_registry_snapshots(provider_id);
create index if not exists idx_cosmos_network_metrics_provider_id
  on public.cosmos_network_metric_snapshots(provider_id);
create index if not exists idx_evm_chain_registry_provider_id
  on public.evm_chain_registry_snapshots(provider_id);
create index if not exists idx_research_enrichment_linked_evidence_id
  on public.research_enrichment_tasks(linked_evidence_id);
create index if not exists idx_research_enrichment_linked_source_id
  on public.research_enrichment_tasks(linked_source_id);
