# Real dataset intake and validation protocol

**Status:** local validator implemented; no real provider dataset has been ingested or approved by this change.

## What is established

The AWS Public Blockchain Data registry lists Bitcoin and Ethereum datasets maintained by AWS, plus additional datasets maintained by other named providers. It exposes a public S3 bucket and links to a project licence. Public bucket access and the registry's "free" description establish access/cost information, not a blanket grant for NEXORA's commercial use, retention, redistribution, or AI processing. Each dataset maintainer and the applicable licence must be reviewed separately.

The current Bitcoin and Ethereum mappers are offline transformations. They do not fetch from S3, and they deliberately avoid unsafe floating-point monetary fields. No production dataset has been pulled by these tools.

## Intake gate

`data-sources/real-dataset-intake.mjs` validates a locally supplied JSON-array or NDJSON export only after a matching, approved, time-bounded permission record authorises both `query` and `derived_analytics`.

The manifest must include:
- stable source and dataset IDs;
- HTTPS source URI and permission record ID;
- schema version and retrieval timestamp;
- SHA-256 of the exact payload bytes represented as UTF-8 text;
- exact row count and supported format.

Optional quality checks detect duplicate record IDs, invalid observation timestamps and stale rows. The validator does not return the payload or records. It never fetches, persists, publishes, activates a provider, or infers rights.

**Not supported:** Parquet, compressed files, arbitrary binary payloads, schema-specific field semantics, or automatic provider access. These require separately reviewed adapters and tests; do not convert files or query remote buckets until the relevant permission record exists.

## Current source decisions

| Dataset/source | Technical position | Rights position | Next gate |
|---|---|---|---|
| AWS Bitcoin | Offline mapper exists; floating-point value fields excluded | Dataset-specific downstream rights not approved | Obtain written confirmation from AWS and dataset maintainer for query, analysis, retention and intended display |
| AWS Ethereum | Offline mapper exists; schema mapping tests exist | Dataset-specific downstream rights not approved | Same as above; validate table/schema version and exact intended operations |
| Alternative.me Fear & Greed | Public API docs allow commercial use with prominent attribution next to display | Conditional on adjacent attribution and current terms | Browser verify attribution placement, timestamp and failure state |
| Frankfurter reference FX | Underlying rates originate from central banks/institutions | Frankfurter cannot grant upstream rights; source terms vary | Verify the originating institution and pair; label as reference, not executable FX |
| DefiLlama | Public frontend data withheld | Written commercial/public display and storage permissions not established | Keep withheld pending written source-specific consent |
| CoinGecko Demo | Not queried by public frontend | Non-commercial Demo entitlement does not clear commercial display | Keep withheld until suitable plan and exact rights are confirmed |
| CoinMarketCap | Internal/backend comparison only | Account-specific customer-facing rights unconfirmed | Keep out of public UI pending written/account-specific confirmation |

## Operational rule

A successful local checksum/schema/quality validation is a technical result only. It is not permission to persist, retain historical data, display publicly, commercialise, redistribute, derive analytics, or process with AI. Those operations must each be authorised and separately rechecked at release time.
