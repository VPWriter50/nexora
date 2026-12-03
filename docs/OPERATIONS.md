# NEXORA operations runbook

## Current scheduled ingestion

| Provider | Function | UTC schedule |
|---|---|---|
| DefiLlama | `sync-defillama-chains` | Daily 00:00 |
| CoinGecko | `sync-coingecko-markets` | Daily 00:15 |

These schedules were observed in the live Supabase project. Confirm status and recent run outcomes before relying on them.

## Before any production change

1. Verify a fresh owner-run Free-plan CLI logical export (roles/schema/data) and its SHA-256 manifest using `scripts/verify-manual-export.mjs`; the 27 November archive is historical only and Supabase Free has no managed automatic backups/PITR.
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


## New multi-source collector (branch only)

`ingest-public-intelligence` is implemented in the feature branch but is **not deployed**. It currently collects candidate records from DefiLlama, Alternative.me, the MIT-licensed Ethereum Chain Registry and GitHub. The Alternative.me daily observation is also upserted into `market_sentiment_snapshots` for cached public dashboard display with adjacent attribution. DEX Screener, GeckoTerminal, Mempool.space, Binance Spot and Kraken adapters are feature-flagged and disabled by default pending provider terms/usage review.

When separately approved and deployed:
- Start with one manual run using the verified service-role scheduler JWT.
- The collector runs provider groups and independent endpoints concurrently, with a 20-second timeout per HTTP request. A slow or failed endpoint should not block other providers.
- Confirm each provider run has a terminal status and inspect `ingestion_records` for expected `pending` candidates. The current collector writes endpoint-task failures into `ingestion_runs.records_failed`; the operations UI labels this count as failed tasks.
- Confirm duplicate query results are collapsed within a run and new runs preserve observation history.
- Review provider errors, rate-limit responses and payload shape changes before scheduling.
- Do not publish or convert candidate records into project facts without primary-source review.
- Add a daily schedule only after manual validation. Do not modify the existing DefiLlama/CoinGecko schedules as part of this rollout.

Feature flags (all unset/false by default): `ENABLE_DEXSCREENER_DISCOVERY`, `ENABLE_GECKOTERMINAL_DISCOVERY`, `ENABLE_MEMPOOL_DISCOVERY`, `ENABLE_BINANCE_MARKET_DISCOVERY`, `ENABLE_KRAKEN_MARKET_DISCOVERY`. Optional `GITHUB_TOKEN` is server-side only.

## Ethereum Foundation RSS parser controls

The Ethereum Foundation feed adapter delegates parsing to
`supabase/functions/ingest-public-intelligence/rss-parser.mjs`. The parser:

- accepts RSS and Atom item/entry structures, including namespaced tags;
- rejects DTD/entity declarations and feed bodies larger than 2 MiB;
- caps a parsed feed at 200 entries and stored raw entry text at 100 KiB;
- decodes standard and numeric XML entities without allowing invalid Unicode code points to throw;
- accepts only HTTPS entry URLs whose hostname is exactly `blog.ethereum.org`, with no embedded credentials;
- treats all parsed entries as candidate announcements requiring human classification.

Regression fixtures for RSS, Atom, external-host rejection, insecure links, empty feeds, DTD/entity declarations and oversized feeds run through `tests/smoke-check.mjs`. These are parser regression tests, not a substitute for checking the live feed, source terms or a deployed Edge Function.


## In-app alert evaluator (branch only)

`evaluate-alerts` is implemented but is **not deployed or scheduled**. It requires the proposed
`alert_notifications` table, created by `supabase/proposed/alert-notifications.sql` after
`user-workspace.sql`. Rehearse the full proposed migration chain against a fresh isolated restore of the owner-run export before any production use.

Supported rules:
- `price_threshold`: filters must include `token_id`, `direction` (`above` or `below`),
  and numeric `threshold_usd`. The evaluator checks the latest non-null price snapshot only
  when its `observed_at` timestamp is valid, not in the future, and no older than 48 hours.
  An optional `max_snapshot_age_hours` filter can narrow or widen that freshness window
  from 1 to 168 hours. Missing, stale or future-dated snapshots do not trigger notifications.
- `token_unlock`: optional `token_id`; `days_ahead` defaults to 7 and is clamped to 1–90.
  Only unlock rows whose `verification_status` is exactly `verified` can notify.
- `intelligence_update`: checks accepted `github_security_advisory` and `official_project_announcement` records from the last 24 hours by default (`since_hours` 1–168). Optional `record_types` and `minimum_severity` filters are supported. Only records whose `processing_status` is `accepted` trigger; pending candidates never notify. Notifications retain the source URL and are deduplicated per rule/record. The query caps at 5,000 records and reports an error if truncated.

Other saved rule types, including project/funding/campaign events, are skipped. Rules and unlock records are paginated (up to 5,000 of
each per evaluation); the response explicitly reports `rules_truncated` or
`unlock_rows_truncated` if that safety cap is reached. Unlock token names are batch-loaded
rather than fetched one row at a time. Notifications are private under RLS and idempotent per
rule/event. A price threshold creates one notification for that rule/threshold; it does not
re-arm after the price later crosses back. Unlock notifications are unique per unlock row and
rule. The evaluator uses only a service-role JWT and must be called server-to-server; never
place the service-role key in browser code. There is no email or push delivery.

After separately approved deployment and SQL rehearsal, manually invoke the evaluator first,
inspect its `rules_evaluated`, `notifications_inserted`, `rules_skipped` and `errors`
response, and verify the authenticated inbox can read and mark notifications as read. Add a
schedule only after this manual check; do not assume the evaluator is running merely because
rules are saved.


## EVM testnet candidate review

The chain registry collector separates records marked `testnet=true` into `evm_testnet_registry`. Reviewers should verify current status, official documentation, faucet availability and explorer links. RPC endpoints are unverified references and must not be used as trusted infrastructure without independent checks. Missing registry status remains `unknown`; do not infer that a chain is active from its presence in the registry.


### Intelligence alert severity filters

For `intelligence_update` rules, `minimum_severity` accepts `low`, `moderate` (or `medium`), `high`, or `critical`. An invalid configured threshold is skipped and reported as an evaluation error; it is never interpreted as a permissive threshold. When a threshold is configured, missing or unrecognized source severity does not satisfy it. Severity remains source-provided metadata, not an independent NEXORA risk rating.


### Candidate acceptance and primary-source evidence

The ingestion review desk requires an analyst note and an HTTPS primary-source evidence URL before a candidate can be marked accepted. The discovered source URL remains separate from the corroborating evidence URL. The proposed ingestion migration adds `verification_evidence_url` with an HTTPS constraint and a verification query for accepted records missing evidence. This is a guardrail, not an automated truth check: analysts must ensure the evidence is official, relevant, current and actually supports the claim. Do not apply the proposed migration to production without backup rehearsal and explicit approval.


The proposed migration also adds a `NOT VALID` database check requiring an HTTPS evidence URL and non-empty analyst note whenever a candidate is newly inserted or updated as `accepted`. This preserves legacy rows for remediation while enforcing the rule on new writes; the verification query reports legacy accepted rows that still need evidence. Review the count before validating the constraint across all historical rows.


Evidence URL validation in the browser also rejects credential-bearing URLs, IP-literal destinations, single-label hostnames and common local/test-only host suffixes. This reduces accidental acceptance of non-public links; it does not prove that a public URL is official or trustworthy. Analysts remain responsible for checking the destination and claim.
