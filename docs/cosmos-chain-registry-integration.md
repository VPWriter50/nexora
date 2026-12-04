# Cosmos Chain Registry integration

- Upstream: https://github.com/cosmos/chain-registry
- Licence: CC-BY-4.0; retain attribution and the licence reference.
- Scope: chain metadata and associated asset lists from chain.json and assetlist.json.
- Worker: Supabase Edge Function sync-cosmos-chain-registry; service-role JWT required.
- Queue: public.cosmos_chain_registry_sync_queue; 50 files per invocation, five concurrent workers.
- Schedule: every 10 minutes; lock lease prevents overlapping workers.
- Storage: append-only snapshots in public.cosmos_chain_registry_snapshots; latest view is service-role only.
- Security: RLS enabled, anon/authenticated privileges revoked, service_role only.
- Usage: internal review only. Registry metadata is community maintained and is not proof of endpoint uptime, security, chain legitimacy, or production suitability.
- Attribution: Sources & Credits page links to the upstream repository and identifies CC-BY-4.0.
