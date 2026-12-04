# Blockscout Pro API integration

NEXORA uses the Blockscout Pro API from a Supabase Edge Function only. The key is stored as the Supabase Edge Function secret `BLOCKSCOUT_API_KEY`; it is never exposed to browser clients or committed to Git.

## Authentication and limits

- Host: `https://api.blockscout.com`
- Authentication: `Authorization: Bearer <proapi key>`
- Data endpoint: `/{chain_id}/api/v2/stats`
- Worker: `sync-blockscout-chain-stats`
- Schedule: every six hours at minute 12 UTC
- Current initial scope: Ethereum (1), OP Mainnet (10), Gnosis (100), Arbitrum One (42161)
- Stored fields: total blocks, total transactions, total addresses, average block time, coin price, market cap, raw provider response, observation time
- Table: `public.blockscout_chain_stats_snapshots`
- View: `public.v_blockscout_latest_chain_stats`

## Initial entitlement test (2026-12-04)

Ethereum, OP Mainnet, Gnosis, and Arbitrum One returned HTTP 200 and were stored. BNB Smart Chain and Avalanche returned HTTP 404; Polygon and Base returned HTTP 402. The latter two may require plan/chain entitlement. Unsupported or non-entitled chains are excluded from the scheduled worker until separately verified.

All snapshots are internal service-role data. RLS is enabled and anon/authenticated privileges are revoked. No public display or redistribution is enabled; review applicable Blockscout terms before publishing derived or raw data.

## Key rotation

If the key is rotated in the Blockscout DevPortal, update the Supabase Edge Function secret `BLOCKSCOUT_API_KEY`. Never paste the key into chat, source control, or SQL.
