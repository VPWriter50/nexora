# The Graph Foundation Gateway integration

## Operating mode
- API key authentication is verified from Supabase Edge Functions.
- Provider record remains inactive; ingestion is manual only and no cron schedule exists.
- GRAPH_API_KEY is read from Supabase Edge Function Secrets, never source control or client-side code.
- Do not enable recurring ingestion until key spending limits and subgraph restrictions are checked and dataset licensing/redistribution terms are reviewed.

## Validated candidates
| Dataset | Subgraph ID | Result |
|---|---|---|
| Uniswap v3 Ethereum | 5zvR82QoaXYFyDEKLZ9t6v9adgnptxYpKpSbxtgVENFV | Valid GraphQL; no indexing errors |
| Lido Arbitrum One | Sxx812XgeKyzQPaBpR5YZWmGV5fZuBaPdh7DFhzSwiQ | Valid GraphQL; no indexing errors |
| ENS | 5XqPmWe6gjyrJtFn9cLy237i4cWw2j9HcUJEXsP5qGtH | Valid GraphQL; no indexing errors |
| Uniswap v4 Ethereum | DiYPVdygkfjDWhbxGSqAQxwBKmfKnkWQojqeM2rkLb3G | Excluded: _meta.hasIndexingErrors=true |

## Storage and normalization
- the_graph_subgraph_snapshots stores bounded raw GraphQL payloads, subgraph/deployment IDs, indexed block, source URL and observation time. Internal-only.
- protocol_metric_snapshots stores normalized numeric metrics with units, indexed block and source metadata. Internal-only and idempotent by subgraph/deployment/block/metric.
- v_protocol_metric_snapshots_latest is a service-role-only security-invoker view.
- Current normalized extraction is limited to Uniswap v3 Ethereum factory-level pool_count, transaction_count and cumulative_volume_usd.
- Lido Arbitrum and ENS remain raw snapshots. Small samples cannot support total transfer counts, TVL, total names or other aggregate metrics.

## Verified extraction
Manual run on 2026-12-04 returned HTTP 200 and saved fresh snapshots for all three validated subgraphs. Uniswap v3 saved three normalized metrics at indexed block 26,555,612:
- pool_count: 74,787 pools
- transaction_count: 160,096,092 transactions
- cumulative_volume_usd: 1,949,500,428,582.701884991533865688667 USD

These are subgraph-reported cumulative factory values, not 24-hour activity or audited financial figures.

## Security and billing
RLS is enabled. anon and authenticated have no SELECT privilege on normalized metric storage; service_role only. No public frontend is wired to this data. Foundation Gateway queries are billed against the Studio API key; a free monthly allowance exists and paid usage may apply beyond it. Restrict keys to intended subgraphs and set a conservative monthly spending limit before recurring use.
