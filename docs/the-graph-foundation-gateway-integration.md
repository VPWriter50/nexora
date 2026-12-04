# The Graph Foundation Gateway integration

## Status
- API key authentication verified from a Supabase Edge Function.
- Manual bounded ingestion deployed as `sync-graph-subgraph-snapshots`.
- The provider remains inactive and no cron schedule is installed. This deliberately prevents background queries and unplanned usage charges.
- Snapshots are internal-only, protected by RLS, and inaccessible to anon/authenticated roles.

## Validated candidate subgraphs
| Dataset | Subgraph ID | Validation |
|---|---|---|
| Uniswap v3 Ethereum | `5zvR82QoaXYFyDEKLZ9t6v9adgnptxYpKpSbxtgVENFV` | GraphQL schema/data valid; no indexing errors |
| Lido Arbitrum One | `Sxx812XgeKyzQPaBpR5YZWmGV5fZuBaPdh7DFhzSwiQ` | GraphQL schema/data valid; no indexing errors |
| ENS | `5XqPmWe6gjyrJtFn9cLy237i4cWw2j9HcUJEXsP5qGtH` | GraphQL schema/data valid; no indexing errors |
| Uniswap v4 Ethereum | `DiYPVdygkfjDWhbxGSqAQxwBKmfKnkWQojqeM2rkLb3G` | Excluded: `_meta.hasIndexingErrors=true` |

## Storage
Migration creates `public.the_graph_subgraph_snapshots`. Each row stores one bounded GraphQL response, source subgraph/deployment identifiers, indexed block, indexing-error status, and observation timestamp. Unique identity is (subgraph_id, deployment_id, indexed_block), preventing duplicate snapshots.

## Execution
The Edge Function `sync-graph-subgraph-snapshots`:
- Requires a service-role JWT.
- Reads `GRAPH_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` from server-side Edge Function environment.
- Queries only the three validated subgraphs with small fixed result limits.
- Rejects GraphQL errors, missing metadata, or indexing-error responses.
- Writes via service-role PostgREST.
- Is not scheduled. Run manually only while monitoring the Studio billing/usage page.

## Cost and publication safeguards
The Graph Foundation Gateway bills queries to the Studio API key; a free monthly allowance applies, with paid usage possible beyond the allowance. Keep a conservative per-key spending limit and review actual plan/usage before installing a schedule. Do not expose this data publicly or redistribute until applicable subgraph licenses and provider terms have been reviewed.
