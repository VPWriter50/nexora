# NEXORA operations runbook

## Current scheduled ingestion

| Provider | Function | UTC schedule |
|---|---|---|
| DefiLlama | `sync-defillama-chains` | Daily 00:00 |
| CoinGecko | `sync-coingecko-markets` | Daily 00:15 |

These schedules were observed in the live Supabase project. Confirm status and recent run outcomes before relying on them.

## Before any production change

1. Verify the latest recovery archive and its SHA-256 manifest.
2. Confirm GitHub default branch SHA and active deployment commit.
3. Export/record schema, policies, grants, functions, triggers and cron definitions.
4. Rehearse SQL against a restored database.
5. Run security, performance and health checks.
6. Review the exact migration and rollback plan.
7. Obtain explicit approval before applying to production or deploying.

## Ingestion health checks

- Latest run status, duration and provider HTTP outcome.
- Discovered, processed and failed record counts.
- Provider coverage compared with the previous run.
- Duplicate natural keys and unexpected null/zero distributions.
- Snapshot freshness and time-series gaps.
- Function logs correlated with ingestion run IDs.

## Incident response

- Do not blindly rerun a failed non-idempotent ingestion.
- Inspect whether partial writes occurred before retrying.
- Preserve the raw provider payload and run metadata.
- Do not delete historical snapshots to make counts appear consistent.
- If a credential may be exposed, rotate it through the secret manager and update the scheduler atomically after verifying the replacement.
