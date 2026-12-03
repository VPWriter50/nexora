# NEXORA staff-access architecture — design decision record

**Status:** Draft; not approved for production  
**Branch:** `security/remediation-public-data-boundary`  
**Depends on:** `docs/security/PUBLIC-DATA-BOUNDARY-DESIGN.md`  
**Production impact:** None. This document does not apply SQL or change permissions.

## 1. Security objective

Separate three audiences that must not inherit one another's access:

- **Public / anonymous:** read only explicitly published, allowlisted data.
- **Ordinary authenticated user:** public data plus only that user's private workspace (watchlists, alert rules and notifications).
- **Research staff:** narrowly authorized internal research operations based on database-owned roles: analyst, reviewer, admin.

The Supabase `authenticated` database role is shared by ordinary users and staff. It is not a staff identity. Never grant general `authenticated` users broad base-table access and assume a staff-only RLS policy will override a permissive public policy. PostgreSQL permissive policies combine with OR semantics.

## 2. Recommended architecture

### A. Keep the role registry private

Use `nexora_private.user_roles` as the authoritative role registry.

- Keep schema usage unavailable to `anon`; do not grant direct table privileges to `anon` or `authenticated`.
- Do not add a user-facing INSERT/UPDATE/DELETE policy on the role table.
- Role assignment and revocation must happen only through a trusted owner/admin operation outside ordinary user-controlled client calls.
- Never derive staff roles from user-editable `user_metadata`, email domain, request parameters, or client-supplied role strings.
- Bootstrap the first admin only after the founder has created and verified their Supabase Auth identity. Use the exact Auth user UUID, not a client-provided email at runtime.
- Keep a separate audit trail for role grants/revocations: actor user ID, target user ID, role, action, timestamp and reason. Do not let the actor spoof their own identity; derive it from `auth.uid()` for in-app changes.

The existing `nexora_private.has_any_role(text[])` helper can remain an internal predicate, but it must be reviewed for owner, search_path, EXECUTE ACL and behavior when `auth.uid()` is null. Do not expose the underlying role table or allow users to call a role-management function.

### B. Split database tables by audience

**Public read-model tables/views**
- Public clients query only explicitly approved `security_invoker` views.
- No direct public or ordinary-authenticated SELECT on mixed-purpose base tables.
- Public views expose fixed columns and approved published rows only.
- Do not create public views over internal evidence, ingestion queues, review history or raw provider payloads.

**Private research tables**
- Examples: `research_sources`, `evidence`, `ingestion_runs`, `ingestion_records`, analyst notes, review events and unpublished internal material.
- Revoke direct `anon` and ordinary `authenticated` access.
- Staff operations go through dedicated RPCs with role checks; service-role ingestion remains server-side.
- Remove any overlapping permissive public policies from these private tables.

**Mixed tables**
- Examples include projects, founders, investors, funding rounds, tokens, campaigns, reports and unlocks.
- Public data comes from the public read model only.
- Staff do not receive blanket base-table grants on the general `authenticated` role. They use purpose-built RPCs or a separately authenticated backend.
- This prevents an ordinary authenticated user from exploiting public row policies to read private columns.

**Per-user workspace**
- `watchlists`, `alert_rules` and `alert_notifications` are not staff tables.
- Keep owner-scoped RLS using `auth.uid() = user_id`.
- Enforce ownership in the database for every insert, update and delete.
- A notification's `user_id` must match the owner of its referenced alert rule, enforced by a composite foreign key or trigger, not by application convention alone.
- A watchlist row should target exactly one of project_id or token_id (XOR), not both and not neither.

### C. Use narrow RPC operations, not generic table gateways

Create one function per business operation, for example:

- `staff_list_research_queue(queue_filter, page_cursor)`
- `staff_get_research_record(record_id)`
- `staff_create_research_draft(project_id, title, research_type)`
- `staff_update_project_facts(project_id, approved_patch)`
- `staff_attach_evidence(record_id, source_url, excerpt, evidence_type)`
- `staff_set_evidence_decision(evidence_id, decision, rationale)`
- `staff_publish_research_report(report_id)`
- `staff_review_campaign(campaign_id, decision, rationale)`

These are operation names only, not finalized schemas. Every function must have a fixed input contract, validate all values, constrain the affected rows, and return only the minimum fields required by the UI.

Avoid:
- Generic `update_any_table(table_name, row_id, json_patch)` functions.
- Dynamic SQL where a caller controls table/column names.
- A single unrestricted CRUD RPC for all research tables.
- Accepting caller-supplied `user_id`, `role`, `created_by`, `reviewed_by` or audit actor IDs.
- Returning `to_jsonb(row)` for a mixed/private record; it can silently expose newly added columns later.

### D. SECURITY DEFINER requirements

A SECURITY DEFINER RPC may be appropriate because it can perform a narrowly scoped operation without granting the client direct access to private tables. It is also a high-risk privilege boundary. Every such function must satisfy all of the following:

1. Owned by a tightly controlled database owner, not an application login.
2. Fixed safe `search_path` (prefer `pg_catalog` and fully qualified object names).
3. No untrusted dynamic SQL; if unavoidable, quote identifiers and validate against a hard-coded allowlist.
4. Explicitly require a non-null `auth.uid()`.
5. Check the required database-owned role inside the function; do not trust a role argument.
6. Validate the target record and every referenced parent/child relationship.
7. Limit updates to named columns and enforce valid state transitions.
8. Use explicit result columns; never return unrestricted row JSON.
9. Revoke EXECUTE from `PUBLIC`, `anon` and any role that does not need it; grant only to `authenticated` where the function itself verifies staff role.
10. Ensure errors do not leak private row contents, secrets or existence of sensitive records.
11. Add audit events with actor derived from `auth.uid()`, operation, target, timestamp and safe before/after field subset.
12. Test that non-staff authenticated users fail even if they know the function name and valid record UUID.

Do not use `current_user = 'service_role'` as the only staff authorization check. SECURITY DEFINER changes `current_user` to the function owner; use `auth.uid()` and the private role registry for user-facing staff RPCs. Keep service ingestion as a separate server-only path.

### E. Staff role permissions

| Operation | Analyst | Reviewer | Admin |
|---|---:|---:|---:|
| Read internal research queue | Yes | Yes | Yes |
| Read evidence and source records | Yes | Yes | Yes |
| Create/edit research drafts | Yes | No | Yes |
| Attach evidence | Yes | No | Yes |
| Change evidence verification decision | No | Yes | Yes |
| Publish/unpublish research reports | No | Yes | Yes |
| Change campaign verification/publication decision | No | Yes | Yes |
| Manage role assignments | No | No | Yes, through separately audited owner-controlled operation |
| Delete core research records | No by default | No | Exceptional, separately audited |

This is a proposed least-privilege matrix. Final decisions about who can publish and who can delete require owner approval. An analyst should not be able to self-approve their own work unless that policy is explicitly chosen and audited.

## 3. Review of the existing proposal

### `research-access.sql`

The current script:
- Gives staff SELECT/INSERT/UPDATE/DELETE policies on mixed-purpose base tables to `authenticated`.
- Also creates permissive public SELECT policies on several of those same tables.
- Grants the general `authenticated` role table-level SELECT and DML privileges.
- Creates `nexora_private.user_roles` and helper functions, but the shared Postgres role remains the fundamental separation problem.
- Commits before creating the public role-introspection function and reviewer guard function/triggers, so the complete script is not one atomic transaction.

**Required change:** do not use its broad staff base-table grants on mixed-purpose tables. Replace them with narrow RPCs or a separate trusted backend. Retain direct staff access only for tables proven private-only, and only if the shared `authenticated` role cannot be used as a proxy for staff without the role check.

### Reviewer trigger

The current reviewer guard trigger is a useful field-level defense for reviewer updates, but it is not a substitute for access isolation. It should be retained only after testing:
- The caller's role is resolved from the database role registry.
- Analyst/admin bypass is intentional and audited.
- Reviewer can change only the named editorial fields.
- No ordinary authenticated user can invoke a path that reaches the trigger with unintended permissions.
- SECURITY DEFINER ownership does not cause `current_user`-based exceptions to misclassify callers.

### Existing role introspection

A function such as `public.nexora_my_roles()` may return the current caller's own role list, but it must:
- Return no other user's roles.
- Return an empty array for unauthenticated callers.
- Be executable only by authenticated callers.
- Never be treated as authorization by the frontend; each protected RPC must independently check roles.

## 4. User-workspace corrections

The current `user-workspace.sql` policy `auth.uid() = user_id` is a sound starting point, but the implementation needs these changes:

1. Add an XOR constraint: exactly one of `project_id` or `token_id` is non-null.
2. Ensure the referenced target is publicly visible/eligible if the UI should allow adding only published entities.
3. Add a unique constraint on `alert_rules(id, user_id)` and a composite FK from `alert_notifications(alert_rule_id, user_id)` to it, or enforce the same ownership rule with a carefully tested trigger.
4. Prevent users from changing immutable owner/creation fields after insert.
5. Grant only the necessary column-level UPDATE privileges or use an RPC for mutable fields.
6. Validate `event_type` against a controlled set and validate `filters` against event-specific schemas/limits.
7. Keep alert delivery and scheduler execution server-side; the current table design stores rules but does not deliver alerts.

## 5. Migration and test plan

Do not implement production SQL until these steps are complete:

1. Inventory the full live schema, table and column ACLs, all RLS policies, views, function owners, function ACLs, default privileges and triggers.
2. Mark every table as public read model, private research, mixed, per-user workspace or service-only.
3. Approve the analyst/reviewer/admin matrix and report publication policy.
4. Design each RPC contract with exact input/output columns and role requirements.
5. Build a clean isolated Supabase test project/restore with real Auth users for each audience. The current local restore has no Auth users/identities, so it cannot prove this boundary.
6. Apply the proposed migrations only to that isolated environment.
7. Run negative tests as anon, ordinary authenticated, analyst, reviewer, admin and service-role. Include direct table access, views, RPCs, nested relationships, guessed UUIDs, forged user IDs, privilege escalation, and unauthorized field changes.
8. Verify logs and audit rows identify the real caller, and verify revoked roles lose access immediately.
9. Rehearse app workflows, ingestion and rollback.
10. Only after all checks pass, request explicit approval for a production change window.

## 6. Acceptance criteria

- Ordinary authenticated users cannot read private research rows or private columns through direct table access, views, joins or RPCs.
- Staff cannot obtain privileges by changing client metadata or supplying another user's ID.
- Every staff RPC checks `auth.uid()` and database-owned role membership internally.
- Reviewers cannot change analyst-owned content; analysts cannot self-approve editorial decisions under the proposed matrix.
- No generic table/column update RPC exists.
- Per-user workspace rows are inaccessible to other users and ownership cannot be reassigned.
- Notification ownership is tied to the owner of the referenced alert rule.
- Service ingestion credentials are never exposed to browser clients.
- All cross-role tests pass in a real Auth-enabled environment.

## 7. Explicit non-actions

This design does not create or modify database objects, role assignments, Supabase Auth users, Edge Functions, secrets, production permissions, or GitHub's existing PR #1. It is a review artifact only.
