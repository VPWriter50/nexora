# NEXORA production backup and isolated restore runbook

**Status:** NOT EXECUTED — operational checklist only  
**Project ref:** `vbsfwjrezueougnjbtfe`  
**Prepared:** 3 December 2026

This runbook does not create a backup, connect to production, or run a restore. It is a controlled procedure for an authorized operator with an approved database connection and a separate disposable restore target.

## Safety rules

- Never use the production connection string as a restore destination.
- Never run `pg_restore --clean`, `DROP DATABASE`, `TRUNCATE`, or Supabase project restore against production.
- Do not paste database passwords, connection strings, service-role keys, or access tokens into chat, GitHub issues, repository files, shell history, or CI logs.
- Store the archive outside the repository in encrypted storage with access restricted to the owner.
- Record the source project ref, UTC capture time, PostgreSQL client version, archive size and SHA-256 checksum.
- The backup must be fresh and complete. A schema-only dump or GitHub repository backup is not a database backup.
- The restore target must be disposable and isolated, with no production integrations, secrets, webhooks, or scheduled ingestion enabled.

## 1. Preflight

Use a trusted machine with PostgreSQL client tools installed. Obtain the connection URI from the Supabase Dashboard's database connection settings, using a direct connection or supported session pooler configuration.

Check the client and connection without printing the password:

```sh
pg_dump --version
psql "$NEXORA_PRODUCTION_DB_URL" -X -v ON_ERROR_STOP=1 -Atc \
  "select current_database(), current_user, version();"
```

Set `NEXORA_PRODUCTION_DB_URL` in a protected shell environment or password manager. Do not put its value in a command literal or commit it.

Confirm sufficient local encrypted storage and that the selected archive path is outside the Git repository.

## 2. Create the full archive

Capture a custom-format full database archive:

```sh
umask 077
pg_dump --dbname="$NEXORA_PRODUCTION_DB_URL" \
  --format=custom \
  --verbose \
  --file="$HOME/nexora-production-YYYYMMDD-HHMMSS.dump"
```

Replace the timestamp in the output filename with the actual UTC capture time. Keep the original archive immutable. If the database is too large or the connection drops, do not label a partial file as a successful backup; retry from a clean output path.

Validate that the archive is readable and calculate its checksum:

```sh
pg_restore --list "$HOME/nexora-production-YYYYMMDD-HHMMSS.dump" >/dev/null
shasum -a 256 "$HOME/nexora-production-YYYYMMDD-HHMMSS.dump"
ls -lh "$HOME/nexora-production-YYYYMMDD-HHMMSS.dump"
```

Record the command exit codes, archive size, checksum and capture time in the private operational record. Do not upload the archive to this public repository.

## 3. Restore to an isolated target

Provision a separate disposable PostgreSQL/Supabase-compatible target. Confirm its host/project ref is not the production host/ref. Keep external ingestion, cron jobs, edge-function schedules and provider calls disabled.

First inspect the archive:

```sh
pg_restore --list "$HOME/nexora-production-YYYYMMDD-HHMMSS.dump" | less
```

Restore into a fresh empty target database using the target's supported connection method:

```sh
pg_restore --dbname="$NEXORA_RESTORE_DB_URL" \
  --verbose \
  "$HOME/nexora-production-YYYYMMDD-HHMMSS.dump"
```

Do not add `--clean` or point this command at production. If role ownership, extensions, Supabase-managed schemas, or ACLs cause restore errors, stop and resolve them on the disposable target; do not silently skip failed objects and call the restore successful.

## 4. Validate the restored copy

1. Confirm the target host/project ref and PostgreSQL version.
2. Compare public table counts, columns, constraints, indexes, policies, triggers, functions, sequences, grants, owners and default ACLs with the source inventory.
3. Run `supabase/proposed/security-postflight.sql` on the restored target.
4. Run the proposed migration sequence in dependency order:
   - `security-hardening.sql`
   - `research-access.sql`
   - `user-workspace.sql`
   - `intelligence-ingestion.sql`
   - `alert-notifications.sql`
   - `provider-intelligence.sql`
   - `funding-opportunities.sql`
   - `performance-indexes.sql`
5. Run the SQL assertions and the full idempotency pass.
6. Confirm the existing ingestion functions and intended public read endpoints still work.
7. Confirm no test step calls production or activates provider integrations.

A successful restore requires no unresolved restore errors and a successful post-restore schema/data/grant reconciliation. CI against a disposable fixture does not satisfy this gate.

## 5. Evidence required before production approval

- Source project ref and source database version.
- UTC backup timestamp.
- Archive byte size and SHA-256 checksum.
- Successful `pg_restore --list` result.
- Isolated target identifier and PostgreSQL version.
- Restore command exit status and complete restore log.
- Before/after table, policy, function, trigger, grants and default-ACL comparison.
- Successful full migration and idempotency logs.
- Explicit sign-off for the exact production migration and deployment.

## Current NEXORA status

No fresh production backup or isolated restore has been created or verified. The project owner has previously reported that the available plan/tool access does not provide a backup/export workflow. This runbook is preparation only; it does not remove that blocker or authorize production changes.
