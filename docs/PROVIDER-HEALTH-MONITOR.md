# NEXORA provider operations monitor

Updated: 2026-12-03

## Location and access

The provider operations monitor is embedded in `web/provider-review.html` under the staff-only Provider Intelligence workspace. It is not a public dashboard or a separate deployment surface.

Access is gated by the existing Supabase Auth session and `public.nexora_my_roles()`. Only approved `admin`, `analyst`, and `reviewer` roles can load the workspace. The monitor performs read-only SELECT queries against:

- `public.data_providers`: provider identity and registry metadata.
- `public.ingestion_runs`: the latest 250 run records, ordered by start time.

The existing staff access migration grants the relevant read path to approved staff. This dashboard does not use the service-role key, mutate provider records, trigger ingestion, or change provider activation flags.

## Health states

The browser computes the same operational classifications as the ingestion health summary:

| State | Meaning |
| --- | --- |
| `healthy` | A successful run exists within the provider freshness target and the latest run is completed without a newer unsuccessful run. |
| `degraded` | A recent successful run exists, but the latest run is partial/failed or there are unsuccessful runs after the latest success. |
| `stale` | The most recent successful run is older than the provider freshness target. Staleness takes precedence over a newer failed run. |
| `never_succeeded` | No successful run exists in the available run history. |

Default freshness target is 24 hours. Frankfurter daily reference-rate observations use 36 hours because they are daily-published reference data, not intraday executable quotes.

A run is not accepted as a successful freshness signal if its start/completion timestamp is missing, unparsable, future-dated relative to the database/server clock, or internally inconsistent (completion earlier than start). A materially anomalous latest run is surfaced as a timestamp warning and degrades an otherwise fresh provider; a future-dated completion is never used as the last-success timestamp. The monitor uses server-recorded timestamps, so it does not apply a client-clock grace window.

The card view shows the latest run state/time, time since last success, target age, records discovered/processed/failed, consecutive unsuccessful runs, and bounded latest error text. The top-level counters summarize the currently registered providers.

## Interpretation and limitations

- This is ingestion operations monitoring, not a source-quality or investment-risk score.
- A successful run does not prove completeness, correctness, freshness of every individual record, security, licensing, or permission to redistribute upstream data.
- Only the latest 250 ingestion runs are queried. A provider with no success in that window is labelled `never_succeeded`; this does not prove it has never succeeded historically.
- A 24/36-hour threshold is a monitoring default, not a guarantee about an upstream provider's publication schedule.
- The monitor intentionally does not show secrets, authorization headers, or full raw upstream responses.
- If the role query or either read query is unavailable, the monitor reports unavailable rather than weakening access controls or falling back to privileged credentials.

## Verification

The smoke suite checks for staff-role gating, read-only source queries, all four states, the FX freshness exception, and bounded error display. The workflow also runs browser-module parsing and Edge Function type-checking. SQL migration rehearsal runs against a disposable PostgreSQL 17 fixture, not a restored production backup.

## Release boundary

This is a branch-only change on `build/nexora-production-foundation`. It does not apply SQL to Supabase, deploy an Edge Function or website, enable any provider adapter, or merge PR #1. Production release still requires a fresh verified backup, isolated restore/rehearsal, security review, and explicit owner approval.
