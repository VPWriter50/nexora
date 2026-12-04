select cron.alter_job(11, schedule := '58 * * * *');
update public.data_providers
set notes = 'Uses the official shared mainnet JSON-RPC endpoint for low-frequency hourly network telemetry. Methods include health, finalized block height, epoch/slot information, node version and recent performance samples. Shared endpoint is rate-limited and has no SLA; this is research monitoring only, not production infrastructure or bulk indexing. Official docs recommend a dedicated RPC provider for production.'
where slug='solana_json_rpc';
