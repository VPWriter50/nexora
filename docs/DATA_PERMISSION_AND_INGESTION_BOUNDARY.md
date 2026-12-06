# NEXORA data permission and ingestion boundary

**Status:** implementation specification and local gate; no provider permission is implied and no live feed is enabled.

## Data-first sequence

1. Prefer genuinely free, primary-source or openly licensed datasets.
2. Record the dataset owner, maintainer, official terms, update cadence, attribution and cost.
3. Obtain written confirmation for the intended NEXORA use where the published licence is ambiguous or insufficient.
4. Create a permission record that names the exact provider/source, authorised operations, evidence URL, start/end dates, restrictions and reviewer.
5. Run a local or isolated staging ingestion test only after the relevant query/access right is established.
6. Enable persistence, historical retention, public display, commercial use, derived analytics, AI processing or redistribution only when each operation is separately authorised.
7. Recheck expiry, changed terms, revocation and attribution before release.

## Rights are separate

A permission to query does not imply permission to persist. Permission to display does not imply permission to redistribute. Permission to use data commercially does not imply permission to provide bulk downloads or a reusable API. AI processing and derived analytics are separately tracked because provider terms may treat them differently.

## Current priority sources

| Source | Data opportunity | Current gate |
|---|---|---|
| AWS Public Blockchain Data | Free S3 datasets for several networks; daily Parquet | Dataset-level licence and downstream-use review; no ingestion/display approval |
| Google Cloud Blockchain RPC | Public-preview Ethereum RPC; provider describes free preview limits | Preview terms, rate limits, commercial use and retention require review |
| The Graph | Subgraphs/Substreams for indexed on-chain data services | Subgraph-specific rights and network/query costs; grants currently have no open RFPs on public page |
| Alchemy | Multi-chain RPC and indexed data APIs | Account tier, credits, caching, public display and commercial rights require confirmation |
| DefiLlama | Protocol TVL, stablecoins, DEX volume and related aggregates | Written confirmation for intended NEXORA use and retention |
| Castle Labs | Curated on-chain research datasets | Individual cited figures only under published guidance; no bulk redistribution |

## Implementation boundary

- `data-sources/catalog.json` is a research register, not an authorisation registry.
- `permission-gate.mjs` denies by default and requires an approved, source-matched, evidence-backed, time-bounded record.
- Each operation is checked independently: query, persistence, historical storage, public display, commercial use, redistribution, derived analytics and AI processing.
- Multi-operation workflows are atomic: one denied right withholds the whole workflow.
- No API keys, provider secrets, live network clients, production database writes or frontend feed activation belong in this module.
- A future provider adapter must call this gate before staging or publishing data and must preserve raw-source provenance separately from analyst interpretation.

## Next acceptance criteria

- A reviewed permission record exists for each source and each intended operation.
- A deterministic staging fixture passes schema, provenance, freshness and quality checks.
- Provider attribution appears beside any permitted public metric.
- Revocation/expiry immediately blocks further processing and publication.
- Tests cover both allow and deny paths; CI runs them on changes to `data-sources/**`.
