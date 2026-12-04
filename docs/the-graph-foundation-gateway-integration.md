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
- protocol_metric_snapshots stores normalized numeric metrics with units, metric dates, indexed block and source metadata. Internal-only and idempotent by subgraph/deployment/block/metric/date.
- v_protocol_metric_snapshots_latest is a service-role-only security-invoker view. The internal sentinel date used for cumulative metrics is returned as NULL.
- protocol_entity_samples stores bounded, deduplicated entity samples with original JSON payloads and source/indexing metadata. It is not a complete event index.
- Normalized Uniswap v3 Ethereum metrics: pool_count, cumulative transaction_count, cumulative_volume_usd, daily_volume_usd, daily_tvl_usd, and cumulative_transaction_count_by_day.
- Daily metrics are stored by UTC date. Current-day values carry metadata partial_period=true and must not be presented as a complete day.
- UniswapDayData.txCount is treated as a cumulative count observed on each UTC date, not a daily transaction count.
- Lido Arbitrum and ENS entity samples are not totals or protocol-wide metrics.

## Verified extraction
A manual run on 2026-12-04 returned HTTP 200 and saved snapshots for Uniswap v3, Lido Arbitrum One and ENS. The latest run saved 12 normalized Uniswap v3 metric rows, 3 Lido transfer samples, 3 ENS domain samples and 3 ENS transfer samples. Repeated observations are deduplicated by stable entity ID.
At indexed block 26,555,625, the verified Uniswap v3 values included:
- pool_count: 74,787 pools
- transaction_count: 160,096,686 cumulative transactions
- cumulative_volume_usd: 1,949,508,008,581.178979710638488962212 USD
- daily_volume_usd: 229,931,188.84 USD (2026-12-02); 1,112,277,229.29 USD (2026-12-03); 175,952,754.96 USD (2026-12-04, partial UTC day)
- daily_tvl_usd: 1,377,281,341,974.08 USD (2026-12-02); 1,355,613,478,604.20 USD (2026-12-03); 1,304,929,613,944.19 USD (2026-12-04, partial UTC day)
- cumulative_transaction_count_by_day: 159,890,057 (2026-12-02); 160,039,557 (2026-12-03); 160,096,685 (2026-12-04, partial UTC day)

These are subgraph-reported values, not audited financial figures. Current-day values are incomplete and must be labelled accordingly.

## Security and billing
RLS is enabled. anon and authenticated have no SELECT privilege on normalized storage; service_role only. No public frontend is wired to this data. Foundation Gateway queries are billed against the Studio API key; a free monthly allowance exists and paid usage may apply beyond it. Restrict keys to intended subgraphs and set a conservative monthly spending limit before recurring use.
