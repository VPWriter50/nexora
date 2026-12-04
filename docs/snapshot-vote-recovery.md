# Snapshot Vote Recovery

## Why this exists

Snapshot's Hub GraphQL API exposes individual votes through the `votes(first, skip, where)` query. The documented API supports proposal filtering and offset pagination, while the live API currently rejects `skip` values greater than 5,000. Large proposals can therefore contain substantially more votes than the original single-offset queue can retrieve.

The live GraphQL `VoteWhere` input also exposes `created_gte` and `created_lt`. NEXORA uses these time filters to partition each proposal's active period into bounded time windows. This avoids depending on a single offset across the full proposal history.

Official reference: https://github.com/snapshot-labs/snapshot-docs/blob/master/tools/api/README.md

## Architecture

- `snapshot_governance_vote_sync_queue` remains the proposal-level queue for normal vote collection.
- `snapshot_governance_vote_window_sync_queue` handles the 19 proposals previously marked truncated.
- Initial proposal windows are six hours long and use half-open ranges: `created_gte = window_start`, `created_lt = window_end`.
- Each window has independent status, attempt count, timestamps, page counts, and row counters. Per-page heartbeats checkpoint progress so interrupted work can be identified and resumed safely.
- Vote rows are upserted by the unique `vote_id`; repeated pages and recovery retries are idempotent.
- A window that reaches the bounded offset ceiling is subdivided into six smaller windows. Subdivision continues to a maximum depth of four; unresolved windows are explicitly marked `truncated`, never silently called complete.
- Requests are paced at approximately one request per second. Page sizes adapt downward on HTTP 500 responses.
- The function recovers running tasks after 15 minutes without a page heartbeat and retries transient failures with backoff.
- Historical vote rows are append-only during recovery: unique vote IDs are inserted with conflict-ignore semantics, avoiding unnecessary update calls for already stored votes.

## Operations

Edge Function: `sync-snapshot-governance-vote-windows`

- JWT verification remains enabled; the function additionally verifies the service-role claim.
- Each invocation handles two windows to keep high-volume runs bounded.
- Cron schedule: `*/3 * * * *` (UTC), 20 invocations per hour.
- Each invocation still processes at most two windows; API requests remain paced at approximately one per second. The 150-second HTTP timeout and three-minute interval leave a buffer between scheduled invocations.
- The original proposal-level Snapshot vote worker continues at minute 20 each hour.
- ETHBEAT project details continue at minute 5 each hour.

## Monitoring

Service-role-only views:

- `v_snapshot_vote_window_recovery_summary`: proposal-level expected vote counts, stored vote rows, window statuses, and estimated stored coverage.
- `v_nexora_ingestion_operations_health`: queue and latest-run health across ETHBEAT, Snapshot proposal-level votes, and Snapshot time-window recovery.

The saved Supabase notebook **NEXORA Snapshot Vote Recovery** provides the operational queries.

## Completeness and interpretation

- Snapshot proposal `vote_count` is treated as the source's expected total; NEXORA's stored count is measured independently from unique `vote_id` rows.
- A completed time window means the API returned fewer rows than the requested page size within that exact time range. It does not, by itself, prove that every proposal has been fully recovered.
- A proposal should only be treated as fully covered when its stored unique vote count meets the source's expected vote count and no queue windows remain queued, running, retrying, or terminally truncated.
- The API's 60-requests-per-minute default is respected conservatively by one-request-per-second pacing. Higher limits require Snapshot API credentials; this integration does not assume such credentials.
- No vote is cast, changed, or submitted by this ingestion pipeline. It is read-only collection.

## Related migrations

- `20261204060000_create_snapshot_vote_time_window_queue.sql`
- `20261204061000_add_snapshot_vote_window_recovery_views.sql`
- `20261204062000_tune_snapshot_vote_window_schedule.sql`
- `20261204080000_accelerate_snapshot_vote_window_recovery_to_every_3m.sql`
