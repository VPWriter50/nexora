# Bitcoin network telemetry

## Scope

NEXORA now collects low-frequency Bitcoin network telemetry through the public Mempool.space REST API. The integration is backend-only and is not exposed to anonymous or authenticated browser roles.

Captured observations include:

- Mempool transaction count, virtual size and aggregate fee total.
- Recommended fee rates for fastest, approximately 30-minute, one-hour, economy and minimum targets.
- Current block-tip height.
- Current difficulty-adjustment progress, percentage change, blocks remaining, estimated remaining time and estimated retarget timestamp.
- Weekly network hashrate and current mining difficulty.

## Access and operational controls

- No API key is required for the selected public endpoints.
- The provider documents rate limiting and HTTP 429 responses but does not publish a numeric quota in the REST reference.
- The worker calls five endpoints sequentially, with a one-second pause between requests and a 15-second per-request timeout.
- The scheduled job runs every 30 minutes. Keep this cadence conservative; do not use the shared public instance for bulk indexing or high-volume product traffic.
- The Edge Function requires a service-role JWT claim and uses the service-role key only server-side.
- Every run is recorded in `ingestion_runs`; each metric row stores its observation time, provider URL and raw response payload.

## Data interpretation

- Fee rates are expressed in satoshis per virtual byte (sat/vB).
- The aggregate mempool fee field is stored in satoshis, not BTC.
- The difficulty-adjustment endpoint reports remaining time in milliseconds; NEXORA converts it to seconds for the normalized metric.
- Hashrate is stored in hashes per second. Convert to EH/s only for display.
- Values are observations returned by a shared public service, not guaranteed real-time execution quotes or a mining profitability forecast.

## Licensing and publication gate

The provider's public REST documentation confirms that rate limits are enforced, but the documentation reviewed for this integration does not establish a clear commercial redistribution licence for customer-facing display. Therefore:

- Keep these records internal until commercial display, caching and redistribution permissions are confirmed.
- Give provider credit on the Sources & credits page.
- Do not expose raw payloads, endpoint identifiers or internal provider IDs in public-facing research sections.
- If the provider's terms require adjacent attribution, preserve that attribution beside the relevant data or withhold the dataset.

## Official references

- [Mempool.space REST API documentation](https://mempool.space/docs/api/rest)
- [Mempool.space website](https://mempool.space/)
