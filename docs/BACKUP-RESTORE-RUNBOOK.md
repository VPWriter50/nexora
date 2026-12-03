# NEXORA production backup and isolated restore runbook

**Status:** NOT EXECUTED — owner-run export and restore still required  
**Project ref:** `vbsfwjrezueougnjbtfe`  
**Prepared:** 3 December 2026

## Important: Supabase Free plan backup boundary

The Free plan does **not** include Supabase-managed automatic daily database backups or point-in-time recovery. This is not a missing dashboard permission that can be fixed from the connected tools.

Supabase's documented Free-plan path is a **manual logical export** using the Supabase CLI `db dump` command, followed by keeping the resulting files off-site. This is available without upgrading, but it is not the same as a managed physical backup and does not by itself capture every Supabase project resource.

Official references:
- [Supabase database backups](https://supabase.com/docs/guides/platform/backups)
- [Supabase backup and restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Supabase database connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres)

The connected ChatGPT Supabase actions do not expose a safe full-project export operation. They must not be treated as a substitute for the owner-run CLI export.

## Scope and limitations

The documented Supabase CLI workflow exports database roles, schema and data as separate SQL files. The CLI deliberately excludes Supabase-managed schemas such as `auth`, `storage`, and extension-created schemas. Storage object files are not database rows and must be copied separately if they matter to the project. Therefore:

- This workflow creates an application database logical export suitable for NEXORA's schema/data migration rehearsal.
- It is **not** a complete Supabase project backup, and does not automatically include Auth users, Storage object bytes, Edge Function deployments, secrets, cron configuration or other project-level settings.
- Keep a separate inventory/export plan for any Auth users and Storage objects required for a true project migration/DR plan.
- Do not claim a complete project backup from only `schema.sql`, `data.sql`, and `roles.sql`.

## Safety rules

- Never use the production connection string as a restore destination.
- Never run `pg_restore --clean`, `DROP DATABASE`, `TRUNCATE`, or Supabase project restore against production.
- Do not paste database passwords, connection strings, service-role keys, or access tokens into chat, GitHub issues, repository files, shell history, or CI logs.
- Store exports outside the repository in encrypted storage with access restricted to the owner.
- Record the source project ref, UTC capture time, CLI/client versions, file sizes and SHA-256 checksums.
- The restore target must be disposable and isolated, with no production integrations, secrets, webhooks, or scheduled ingestion enabled.

## 1. Preflight

Use a trusted machine with Supabase CLI, Docker Desktop, and PostgreSQL client tools installed. Obtain the connection information from the Supabase Dashboard's **Connect** dialog. Use the direct connection where the network supports IPv6; otherwise use the shared session pooler connection string as Supabase documents. Do not use transaction pooling for a dump/restore workflow.

Confirm the project ref is `vbsfwjrezueougnjbtfe`. If the database password is unavailable, reset it only after checking whether any other systems still depend on the old password; a reset breaks existing connections using it.

Check installed tools:

```sh
supabase --version
docker --version
psql --version
pg_dump --version
```

Use the current Supabase CLI syntax documented at the official link above. Keep the database password out of source control, chat and logs. Do not put the connection URI into a committed file.

## 2. Create the manual logical export (Free-plan compatible)

Create a private directory outside the repository:

```sh
umask 077
BACKUP_DIR="$HOME/nexora-manual-export-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"
```

Read the connection string without placing it in shell history, then run the three official CLI dump operations. Copy the connection string from the Dashboard locally; never send it to ChatGPT or commit it:

```sh
read -rsp "Supabase database connection string: " SUPABASE_DB_URL
printf '\n'
export SUPABASE_DB_URL
```

The commands below use that shell variable. Avoid running them with shell tracing (`set -x`) enabled.

```sh
supabase db dump --remote="$SUPABASE_DB_URL" \
  --role-only -f "$BACKUP_DIR/roles.sql"

supabase db dump --remote='<CONNECTION_STRING>' \
  -f "$BACKUP_DIR/schema.sql"

supabase db dump --remote='<CONNECTION_STRING>' \
  --data-only --use-copy \
  -x storage.buckets_vectors \
  -x storage.vector_indexes \
  -f "$BACKUP_DIR/data.sql"
```

The CLI's default schema/data dump intentionally excludes Supabase-managed schemas, including Auth and Storage, and extension-created schemas. The default schema dump does not include data or custom roles; that is why the separate role-only and data-only commands are required. If any command fails, stop and retain its error locally; do not call the export complete.

Validate that the files exist and are non-empty:

```sh
test -s "$BACKUP_DIR/roles.sql"
test -s "$BACKUP_DIR/schema.sql"
test -s "$BACKUP_DIR/data.sql"
ls -lh "$BACKUP_DIR"
shasum -a 256 "$BACKUP_DIR"/*.sql
```

Record each command's exit code, file size, SHA-256 checksum, source project ref and UTC capture time in a private operational record. Keep a second encrypted off-site copy. Do not upload database exports to this public repository.

Run the repository's local manifest verifier against the private export directory:

```sh
node scripts/verify-manual-export.mjs "$BACKUP_DIR" > "$BACKUP_DIR/manifest.json"
```

The verifier opens each expected artifact without following symlinks, checks that it is a regular, non-empty file, and emits byte sizes and SHA-256 hashes without recording the local export-directory path. It does not parse SQL, verify semantic completeness or prove restore success. Keep the manifest with the encrypted export copy.

## 3. Restore to an isolated target

Provision a separate disposable Supabase project or compatible PostgreSQL target. Confirm its host/project ref is not production. Keep external ingestion, cron jobs, Edge Function schedules and provider calls disabled.

Follow Supabase's current CLI restore instructions for the selected target. Restore only into the empty disposable target, and inspect the SQL files before execution. Do not blindly replay role grants/default privileges into a target with different managed roles. Reconcile owners, extensions, Supabase-managed schemas and ACLs deliberately. If any restore step errors, stop and resolve it on the disposable target; do not silently skip failed objects and call the restore successful.

Because the CLI export excludes Auth and Storage, this restore rehearsal validates the NEXORA application database schema/data only unless those separate resources are independently exported and restored through supported methods.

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
6. Confirm no test step calls production or activates provider integrations.
7. Record any exclusions and any schema/data rows that could not be restored.

A successful rehearsal requires no unresolved restore errors and a successful post-restore schema/data/grant reconciliation. CI against a disposable fixture does not satisfy this gate.

## 5. Evidence required before production approval

- Source project ref and source database version.
- UTC export timestamp.
- All export file byte sizes and SHA-256 checksums.
- Successful export command exit statuses.
- Explicit inventory of excluded Supabase-managed resources (Auth, Storage, extensions and project-level configuration).
- Isolated target identifier and PostgreSQL version.
- Restore command exit statuses and complete local restore logs.
- Before/after table, policy, function, trigger, grants and default-ACL comparison.
- Successful full migration and idempotency logs.
- Explicit sign-off for the exact production migration and deployment.

## Current NEXORA status

No fresh owner-run export or isolated restore has been created or verified in this session. Supabase Free plan's lack of managed automatic backups is acknowledged; the no-cost manual CLI logical export route is documented above. The owner must execute it locally because the connected tools do not have the database password or a safe export capability. This runbook does not authorize production changes and does not claim a complete project backup.
