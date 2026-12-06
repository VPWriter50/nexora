# NEXORA Market Data Adapter Contract — v1

Status: **Implemented as an isolated, pure JavaScript contract module with automated unit tests. Not connected to providers, the frontend, Supabase, or any production service.**

## Purpose

Define one provider-neutral envelope and a fail-closed display gate so that a future provider adapter cannot make data visible merely because an endpoint responds.

## Files

- `market-data/contract.mjs` — schema validation, permission gate, freshness classification.
- `market-data/contract.test.mjs` — Node.js built-in test suite; no third-party dependencies.

## Observation envelope

| Field | Meaning |
|---|---|
| `asset_id` | Stable NEXORA asset identifier |
| `symbol`, `name` | NEXORA asset metadata |
| `source_id`, `source_label`, `source_url` | Provenance for one source |
| `metric_key`, `metric_value`, `quote_currency` | Normalized observation |
| `observed_at`, `received_at` | Source and NEXORA receipt timestamps |
| `freshness_state` | fresh / delayed / stale / missing / withheld |
| `quality_state` | verified / provisional / invalid |
| `methodology_version` | Version of NEXORA normalization rules |
| `attribution_text`, `attribution_url` | Attribution required by the provider agreement |
| `licence_record_id` | Traceable internal permission record |

Raw payloads, API keys, secrets and authorization headers are explicitly rejected.

## Display release gate

Display is allowed only when all conditions pass:
1. The observation envelope is structurally valid.
2. Permission record status is explicitly `approved`.
3. Permission record ID exactly matches the observation's licence record ID.
4. Permission review and expiry timestamps are valid; permission has not expired.
5. Permission scopes explicitly include `public_display`, `commercial_use` and `redistribution`.
6. The metric is included in the allowed metric list when that list is specified.
7. Observation quality is `verified`; freshness is not missing or withheld.

This is a technical enforcement baseline, not a legal determination. Provider-specific agreements may require additional scopes such as territories, caching, historical retention, derived works, aggregation, AI/model use, or separate exchange rights. Those must be represented in the permission registry and enforced before an adapter is activated.

## Freshness

Default thresholds are 60 seconds for `fresh`, 300 seconds for `delayed`, and older observations as `stale`. These are generic defaults, not universal market-data SLAs. Each metric/provider adapter must configure thresholds consistent with its agreement and update cadence. Future timestamps are classified as `missing`.

## Integration boundary

A future provider adapter may:
- Run server-side only.
- Parse provider-specific responses into the normalized envelope.
- Attach a permission-record identifier resolved from an approved internal registry.
- Call validation and display-gate functions before any persistence or response to clients.

It must not:
- Place provider secrets in browser code.
- return raw provider payloads to the client.
- Treat public endpoint accessibility as a licence.
- Blend sources unless comparison/aggregation is licensed.
- persist data unless caching/retention is licensed.
- send provider data to AI/ML systems without explicit permission.

## Verification

Run locally with Node.js 20 or later:

```sh
node --test market-data/contract.test.mjs
```

No live provider requests are part of these tests.
