insert into public.data_providers
(name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes,updated_at)
values
('The Graph Foundation Gateway','the_graph_gateway','indexed_blockchain_data','https://thegraph.com/','https://thegraph.com/docs/en/subgraphs/providers/graph-foundation/overview/','api_key_required_free_allowance_available',false,true,'Candidate integration only. Requires a Subgraph Studio API key and explicit subgraph IDs for the chosen datasets. Free allowance is plan-defined and must be confirmed in the account before scheduling. No ingestion enabled.',now()),
('Blockscout API','blockscout_api','blockchain_explorer_api','https://www.blockscout.com/','https://docs.blockscout.com/','api_key_required_free_tier_chain_dependent',false,true,'Candidate integration only. API key required for the Pro API; free-tier access and limits vary by chain, and some chains require paid access. No ingestion enabled until chain coverage, quota and data-use terms are confirmed.',now())
on conflict (slug) do update set
name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,
api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,
is_active=false,attribution_required=true,notes=excluded.notes,updated_at=now();