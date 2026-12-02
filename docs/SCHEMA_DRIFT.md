# Schema drift and migration source of truth

## Finding

The repository-root `schema.sql` is not a faithful description of the connected production database. It declares a different v0.2 model, including names such as `sources`, `claims`, `reports`, `market_snapshots`, `protocol_snapshots` and `people`. The connected Supabase database instead has 23 public tables including `research_sources`, `evidence`, `research_reports`, `token_market_snapshots`, `ecosystem_metrics_snapshots`, `founders` and `project_updates`.

The same conceptual fields also differ. For example, the old file describes `projects.lifecycle_stage` and `projects.project_status`; production has `project_stage` and `status`. The old file must not be reapplied to the live project or used to generate new migrations without reconciliation.

## Authoritative source for the current build

Until a canonical migration history is reconstructed, use:
1. the live Supabase schema and generated TypeScript database types;
2. the verified November 27 full backup as a recovery snapshot (not as current production state);
3. explicit, reviewed migrations added under `supabase/migrations`.

The live database has grown since the November 27 backup, so restoring that archive is a recovery operation and must not overwrite the current production data.

## Required cleanup

- Reconstruct a canonical migration baseline from the current live schema.
- Compare all constraints, indexes, RLS policies, grants, functions, triggers, extensions and cron jobs.
- Keep historical/legacy schema artifacts labelled as legacy until reconciliation is complete.
- Never apply the root `schema.sql` to production as a bootstrap script.
