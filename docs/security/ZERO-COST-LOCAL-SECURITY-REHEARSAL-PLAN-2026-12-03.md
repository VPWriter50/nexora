# Zero-Cost Local Security Rehearsal Plan — 3 December 2026

**Status:** execution plan; no database or production changes performed by this document.

## Objective

Continue NEXORA security remediation without creating a second hosted Supabase project or incurring additional infrastructure cost. Reuse the existing local PostgreSQL restore and Docker environment for the parts they can safely test. Keep the live Supabase project read-only.

## Non-negotiable boundaries

- No new Supabase project, branch, paid service, subscription, domain, API or hosting resource.
- No DDL, DML, grants, RLS changes, function changes, migrations or deployments on the live project `vbsfwjrezueougnjbtfe`.
- Do not stop, restart, remove, rename, prune or modify the existing Docker containers.
- Do not overwrite or reset the existing local restore database.
- Do not use `supabase db reset`, `supabase migration repair`, `supabase db push`, `docker compose down`, `docker rm`, `docker volume rm`, `docker system prune` or equivalent destructive commands.
- Do not use production service-role credentials in local tests.
- Do not claim hosted Auth, hosted Edge Runtime, scheduled invocation or production behavior has been tested by local PostgreSQL.
- Any new local test database must have a unique name, use a separately allocated local port if needed, and be disposable without touching the two existing containers/databases.
- If isolation cannot be proven before creation, stop and report the blocker.

## Existing local assets to preserve

Previously reported local resources:
- Docker container `nexora-backup-restore-test`, port `127.0.0.1:55432`.
- Docker container `supabase_db_NEXORA-local-restore`, port `0.0.0.0:54322`.
- Public-only restore: 23 public tables, 5,511 rows, 29 validated foreign keys, 23 primary keys, 10 unique constraints, 5 check constraints, 56 indexes, 23/23 RLS enabled, four policies.
- Auth schema contains five inspected tables, with no user or identity records; local restore is not a complete hosted Supabase clone.

These are historical observations, not a live confirmation of current container state. Re-inspect before relying on them.

## Phase 1 — read-only local inventory

On the user's Mac, inspect without changing anything:
1. Docker container names, status, image, port mappings and mounts.
2. Database names and PostgreSQL versions for the two known containers.
3. Whether either database currently accepts local connections.
4. Existing backup/restore files and checksums (metadata only; never print secrets).
5. Current Git branch, working tree status and repository location.

Do not print environment variables, connection strings, passwords, JWTs, API keys or secret files. Redact connection details except localhost port and database name.

**Gate:** if either known container is missing, stopped, unhealthy, or has unexpected mounts/ports, do not attempt repair or restart. Record the discrepancy and stop.

## Phase 2 — choose a safe local test substrate

Preferred order:
1. If a separate disposable database already exists and is demonstrably isolated, use it.
2. Otherwise, create a new uniquely named disposable database in a newly created dedicated local PostgreSQL container, using a separately allocated localhost-only port and no reused volumes.
3. If Docker resources, disk space, image availability or isolation are uncertain, do not create anything; continue with static review only.

Never create the test database inside either existing preservation/restore container. Never mount or reuse their volumes.

A dedicated container is local-only and should not require a hosted Supabase project, but Docker image downloads may consume disk/network. Do not proceed if this creates cost, data or access risk.

## Phase 3 — construct a schema-only rehearsal copy

Use the verified preservation archive or a newly generated, checksummed schema-only export from the local restore. Do not decrypt or disclose the archive password. Do not copy production secrets or real user data.

Before import:
- Verify archive checksum.
- Inspect archive contents and ensure it contains no secrets.
- Confirm target database and port are the disposable test target.
- Record source and target identifiers.
- Confirm no command references production hostnames or project ref.

Import only into the disposable target. Preserve ownership/ACL information only where needed for the specific test and where it does not grant access to the host. Keep the existing local restore unchanged.

## Phase 4 — rehearse proposed security changes incrementally

Do not blindly execute the existing proposed SQL files as a bundle. They were previously reviewed and have known compatibility/security issues.

Test one logical change at a time in the disposable database:
1. Catalog baseline: table/column/constraint/index/policy/grant/default-ACL/function/event-trigger inventory.
2. Public data boundary design and explicit column allowlists.
3. Role registry and staff-only authorization model.
4. Ingestion evidence field disposition.
5. Workspace ownership and notification invariants.
6. Funding opportunity publication boundaries, if retained.
7. Edge Function source and invocation contract as static code review only.
8. Postflight assertions and rollback rehearsal.

After each change, compare catalog snapshots and run focused assertions. Stop on unexpected differences. Preserve each test's SQL, output, exit code and database identifier, with all credentials redacted.

## Phase 5 — local tests that are valid

Local PostgreSQL can test:
- SQL syntax and migration ordering.
- Table/column/constraint/index existence.
- RLS enabled/forced state and policy predicates.
- SQL role/grant metadata, where the local role model is representative.
- Unique constraints and UPSERT conflict targets.
- Foreign keys, check constraints and ownership invariants.
- Trigger/function behavior within the local database.
- Rollback behavior in the disposable database.
- Static schema compatibility with frontend query column names.

Local PostgreSQL alone cannot establish:
- Real Supabase Auth login, JWT claims or user-to-user hosted API behavior.
- PostgREST exposure and all hosted API gateway behavior.
- Hosted Edge Function deployment/runtime behavior.
- Scheduled function invocation identity.
- Hosted secrets, project settings, network restrictions or billing behavior.
- Production performance or production data correctness.

Those remain explicitly unverified until a no-cost, already-available equivalent test environment exists. Do not create paid infrastructure to close these gaps.

## Phase 6 — frontend compatibility

Use source-level tests and static checks against the audited frontend query contracts:
- Verify each selected column exists in the current schema or is deliberately deferred.
- Verify the missing `ingestion_records.verification_evidence_url` dependency is either removed from the client or assigned an approved schema design.
- Verify the absent `market_sentiment_snapshots`, workspace tables and funding-opportunity tables are not required for pages advertised as working.
- Ensure the dashboard handles deferred datasets with a deliberate empty/unavailable state.
- Ensure the public dashboard does not query private `projects` source data directly.
- Ensure browser code contains no service-role key or private server credential.
- Keep the current deployed Cloudflare site unchanged during these checks.

## Phase 7 — results and decision record

Publish a GitHub report containing:
- Local environment inventory (redacted).
- Source backup/checksum reference, without password or secret values.
- Disposable target database identity.
- Exact SQL files tested and their Git commit SHAs.
- Before/after catalog differences.
- Test cases, outputs, pass/fail and known limitations.
- Rollback result.
- Explicit list of hosted behaviors not tested.
- Recommendation for the next smallest safe step.

## Stop conditions

Stop without making changes if:
- The Mac's Docker environment cannot be inspected.
- The known preservation containers or volumes would be touched.
- There is no provably isolated disposable target.
- The backup checksum fails or archive contents include secrets.
- Any command would contact the production Supabase host.
- Disk space or container state is uncertain.
- A test requires hosted resources or non-zero cost.
- A proposed migration has unresolved global default-ACL, data-exposure or role-escalation implications.

## Completion standard

A successful local rehearsal is evidence only for the specific SQL and local PostgreSQL behavior tested. It is not a production approval and does not prove hosted Supabase Auth, Data API, Edge Function or scheduler behavior.

**No production changes are authorized by this plan. No new hosted project is required. The project remains on the previously agreed zero-additional-cost path.**


## Execution record — event-trigger / automatic-RLS compatibility (3 December 2026)

**Status:** three local functional probes passed; all probe changes rolled back. Live production remained read-only.

### Rehearsal target

- Dedicated disposable container: `nexora-security-rehearsal-20261203`.
- Image: `public.ecr.aws/supabase/postgres:17.12.0.002`.
- Container ID: `63520d37bdb9bbd9ffa440021422449eebab4a39cad49bdb28f88ee3734f0257`.
- Port binding: `127.0.0.1:55433:5432`.
- No mounts or reused volumes.
- Existing restore containers and databases were left untouched.

### Baseline and production comparison

The schema-only rehearsal copy contained the same 23 public tables, four policies, one public function, 67 constraints and 56 indexes as the local restore source. RLS was enabled on all 23 public tables. The detailed four anonymous SELECT policies and effective table grants matched the source.

The production project had an enabled `ensure_rls` event trigger for `CREATE TABLE`, `CREATE TABLE AS` and `SELECT INTO`. The schema-only local copy did not contain this database-level event trigger. This is a restore-scope difference, not evidence that production lacks the trigger.

The local function `public.rls_auto_enable()` matched the production function definition and remained owned by `postgres`, SECURITY DEFINER, with fixed `search_path=pg_catalog`.

### Ownership compatibility limitation

A direct attempt to create the event trigger as local superuser `supabase_admin` was rejected because PostgreSQL requires a superuser-owned function for a superuser-owned event trigger, while the production-equivalent function owner `postgres` is not a superuser in this local image.

No ownership or privilege change was made permanent. To exercise the function without weakening the preserved configuration, each functional probe used one transaction that temporarily changed function ownership to `supabase_admin`, created the event trigger, ran the probe, and rolled the transaction back. The function owner was verified restored to `postgres` after each probe.

### Functional test results

| Event operation | Result | Rollback verification |
|---|---|---|
| `CREATE TABLE` | PASS — RLS automatically enabled | Trigger absent; probe table absent; owner restored to `postgres` |
| `CREATE TABLE AS` | PASS — RLS automatically enabled | Trigger absent; probe table absent; owner restored to `postgres` |
| `SELECT INTO` | PASS — RLS automatically enabled | Trigger absent; probe table absent; owner restored to `postgres` |

All three probes raised explicit PASS notices. Each transaction completed with `ROLLBACK`. Post-rollback catalog checks confirmed that no `ensure_rls` event trigger or probe table remained and the function owner was `postgres`.

### Conclusion and limitations

- The function body and all three configured command-tag paths have been functionally exercised successfully in the disposable local database.
- The exact production ownership arrangement could not be recreated in this local image due to its PostgreSQL superuser restriction.
- This does not validate hosted Supabase execution, PostgREST, Auth, Edge Functions, scheduling or production behavior.
- No production DDL, DML, ACL, RLS, function or deployment changes were made.
- No persistent rehearsal objects were left by these tests.

**Next recommended step:** continue with read-only review of default privileges and effective grants, especially the broad `anon` and `authenticated` table privileges, before proposing any public-data-boundary remediation. Do not apply privilege or policy changes to production.
