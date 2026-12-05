# NEXORA canonical on-chain observation schema

**Status:** local/offline schema and deterministic quality checks. No provider is connected, no data is fetched, and no rights are implied.

## Purpose

Different chains and datasets expose different raw structures. NEXORA therefore stores a small common envelope for provenance and cross-chain indexing while retaining chain-specific meaning in separately versioned adapters. This schema is not a claim that all chains share identical transaction or event semantics.

## Canonical envelope

| Field | Meaning |
|---|---|
| chain_id | Stable chain namespace, e.g. CAIP-2 where supported |
| network | Human-readable network label |
| entity_type | block, transaction, event_log, token_transfer, trace or contract |
| source_id / source_uri | Provider identity and HTTPS provenance |
| source_record_id | Stable source-side identifier or deterministic adapter-generated key |
| schema_version | Version of NEXORA's normalized envelope |
| observed_at / received_at | Source observation time and NEXORA receipt time |
| block_number / block_hash | Optional chain location |
| transaction_hash / transaction_index / event_index | Optional transaction/event location |
| addresses | Optional involved addresses; chain-specific interpretation remains in adapter |
| asset_id / amount_raw / amount_decimals | Optional asset reference and exact integer amount representation |
| source_attribution | Attribution string required by the source |
| permission_record_id | Link to the separate permission evidence record; null until approved |

Raw provider payloads are intentionally excluded from this public envelope. If retention is separately authorised, raw data belongs in a restricted staging area with independent retention controls.

## Quality rules

- Required provenance and timestamps must exist.
- Source URI must use HTTPS.
- Block heights are non-negative integer strings after normalization.
- Token quantities remain integer strings; do not convert raw token units to JavaScript floating point.
- Observation time must not be materially in the future.
- Receipt time must not precede observation time.
- Default freshness window is 36 hours; chain-specific cadence must override this deliberately rather than silently.
- Duplicate addresses are removed without changing their first-seen order.
- Quality checks do not grant rights. Permission gate remains a separate mandatory check.

## AWS dataset discovery facts

The AWS registry currently lists Bitcoin, Ethereum, Aptos, Arbitrum, Base, BNB Chain, Cronos, Hyperliquid, Lighter Core, Lighter on Robinhood Chain, Provenance, Stellar, TON and XRP Ledger. The registry says the data is delivered daily as compressed Parquet in date-partitioned paths. Dataset maintainers vary, so AWS bucket availability is not a blanket licence for all datasets. See the official registry and per-dataset documentation before any ingestion.

## Initial implementation sequence

1. Inspect the AWS registry and documentation only; no bulk download.
2. Pick one dataset and confirm its specific licence and maintainer.
3. Map its documented schema to the canonical envelope using a local fixture.
4. Verify the source permission record for each intended operation.
5. Only then test a bounded sample in isolated staging; no production write.


## AWS Ethereum mapping notes

The offline mapper in `data-sources/aws-ethereum-mapper.mjs` currently supports the documented AWS Ethereum tables: blocks, transactions, token_transfers, logs, traces and contracts. It uses the field names in the linked AWS schema reference. It deliberately does not map the schema's floating-point `double` value columns into exact token amounts; exact raw units cannot safely be reconstructed from an already-rounded floating-point value. The mapper is a fixture-level transformation only and does not query S3.

AWS's 2022 blog labels the Bitcoin/Ethereum datasets experimental and not recommended for production workloads. That warning is retained in NEXORA's evaluation; do not position these datasets as a production-grade guaranteed feed without a current written statement from AWS.
