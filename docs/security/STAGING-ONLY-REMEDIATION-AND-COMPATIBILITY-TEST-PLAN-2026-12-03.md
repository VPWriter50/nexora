# Staging-Only Remediation and Application Compatibility Test Plan — 3 December 2026

**Status:** planning document only. This plan authorizes no production or staging changes. It is intended to be executed only after an isolated staging Supabase project and test identities are explicitly approved.

## 1. Purpose and safety boundary

This plan converts the preceding audits into a controlled rehearsal sequence. Its goal is to prove that NEXORA's public dashboard, authenticated research workflows, portfolio workflows, workspace workflows, ingestion operations and backend collectors continue to behave correctly after least-privilege security remediation.

**Hard boundaries**
- Production project `vbsfwjrezueougnjbtfe` is read-only throughout this plan.
- Do not run migration reset, migration push, schema diff apply, DDL, DML, grants, RLS changes, function deployment, secret changes, schedule changes or data imports against production.
- Do not merge PR #1.
- Do not stop, remove or modify the existing local restore containers or preservation archives.
- The existing local restore is a schema/data rehearsal asset, not a complete Supabase staging environment: it has no real Auth identities and does not reproduce hosted Auth, scheduler, Edge Runtime or project settings.
- Any staging project must be isolated, separately named, disposable and explicitly approved before provisioning or modifying it.
- Never use production service-role keys or provider credentials in staging unless a later, explicit security review authorizes a tightly scoped secret copy. Prefer staging-only credentials and synthetic data.
- No destructive reset of any database without a separately reviewed backup, restore test and explicit approval.

## 2. Entry criteria

Do not begin the staging execution until all of these are true:

1. A separate Supabase staging project exists or the user explicitly approves creating one.
2. Its project reference, region, PostgreSQL version and API exposure configuration are recorded.
3. Staging uses synthetic or sanitized data only; no private production records are copied by default.
4. Staging Auth is enabled and at least two distinct test identities can sign in.
5. A third staff test identity can be assigned a staff role only through a trusted administrative process, never through a client-side role update.
6. A separate staging-only service-role key is available to the backend runtime and never placed in browser code.
7. The intended public API model is chosen:
   - **Model A:** exposed public tables with narrow column grants and explicit RLS; or
   - **Model B:** unexposed source schema and a narrow public read-model surface, preferably views/RPCs designed to avoid granting broad source-table access.
8. The public-project dashboard behavior is decided: remove/defer its direct `projects` query or replace it with an explicit published-project read model.
9. Sentiment is explicitly in or out of the first release.
10. Deployed Edge Function drift has been reconciled in source control, and the intended caller/scheduler authorization contract is documented.
11. A rollback owner, test operator and approval record are identified.

If any entry criterion is missing, remain in documentation and local static review. Do not improvise a staging migration.

## 3. Test environments and data

### Environment A — existing local restore

Use only for static SQL rehearsal, schema/constraint checks and non-Auth database behavior. Preserve the existing containers and data. Do not run destructive resets.

Known limitations:
- No real hosted Supabase Auth users/identities.
- Does not test hosted Data API exposure, gateway JWT verification, Edge Runtime, scheduled invocations, secrets or hosted project settings.
- A successful local SQL test does not establish production readiness.

### Environment B — new isolated hosted staging (requires approval)

Use a new project, not the production project. Use:
- Synthetic projects, tokens, ecosystems, providers and ingestion records.
- Two ordinary user identities, User A and User B.
- One staff identity, Staff C.
- One unauthenticated anonymous browser session.
- Staging-only provider mocks or test endpoints; no production ingestion side effects.
- Staging-only service-role key in server-side function secrets.

No production customer/user data is needed for the compatibility tests.

## 4. Remediation workstreams and order

### Workstream 0 — capture a staging baseline

Before changes:
- Record project ref, schema version, extensions, tables, columns, constraints, indexes, policies, grants, default ACLs, functions, triggers, event triggers, Auth settings and deployed function inventory.
- Export a staging-only backup and verify restore to a second isolated test database.
- Capture the current frontend build commit and deployed asset version.
- Record Edge Function source checksums and JWT verification settings.
- Confirm no production secret values are copied into logs or test reports.

**Pass:** baseline and restore verification are stored; staging is demonstrably separate from production.

### Workstream 1 — repair the public dashboard contract

Decide each query separately:

| Dependency | Test-ready target |
|---|---|
| `tokens` | Public read only for approved columns |
| `ecosystems` | Public read only for approved columns |
| `token_market_snapshots` | Public read only for approved market fields; no raw provider payload |
| `ecosystem_metrics_snapshots` | Public read only for approved metrics; no raw provider payload |
| `projects` | No direct public source-table access; defer query or use a published read model |
| `market_sentiment_snapshots` | Exclude from first release unless table, source rights, attribution and read model are separately approved |

Tests:
- Anonymous visitor can load all four approved public datasets.
- Anonymous visitor cannot INSERT, UPDATE, DELETE, TRUNCATE, or read unapproved columns.
- Anonymous visitor cannot read draft/unpublished project or research records.
- Anonymous visitor cannot query source tables through alternate table names, views or RPCs to bypass the publication boundary.
- Browser network requests contain no service-role key or private server secret.
- A public dashboard with an absent/deferred optional feature degrades gracefully rather than treating it as a total connection failure.

### Workstream 2 — role registry and authenticated research authorization

Implement only in staging after the role model is approved:
- Private role registry in an unexposed schema.
- Trusted provisioning of staff roles; no self-assignment path.
- A minimal `nexora_my_roles()` response that reveals only the current caller's permitted role labels.
- Staff-only policies or narrow operations for research sources, evidence, reports, campaigns and portfolio tables.
- No blanket table-level DML for the general `authenticated` role.
- Explicit column restrictions for review status, analyst notes, publication status and other privileged fields.

Tests with User A, User B and Staff C:
- User A cannot read or write staff research records.
- User B cannot read or write staff research records.
- User A cannot assign itself Staff C's role or modify the role registry.
- User A cannot read User B's role assignments.
- Staff C can perform only the approved research/portfolio operations.
- A staff-only page is hidden for ordinary users, but direct API calls are also denied by the database.
- Role changes take effect as designed for existing sessions; stale JWT behavior is documented and tested.
- Unauthenticated callers cannot invoke staff operations.

### Workstream 3 — repair the ingestion evidence field

The frontend currently expects `ingestion_records.verification_evidence_url`, absent from live schema.

Before choosing a repair:
- Inspect the proposed ingestion migration and current normalization contract.
- Decide whether evidence URL belongs on the ingestion record or should be represented by a row in the existing evidence/research-source model.
- Define URL validation (HTTPS, allowed schemes, maximum length, normalization) and source attribution requirements.
- Define whether the field is staff-only and whether any public response may include it.
- Avoid storing private notes or internal reviewer rationale in a public field.

Tests:
- A valid HTTPS evidence URL is accepted by the intended staff workflow.
- Invalid schemes and malformed URLs are rejected.
- Ordinary authenticated and anonymous callers cannot write the field.
- Public clients cannot read internal verification notes.
- The page handles older rows with no evidence URL.

### Workstream 4 — workspace and notifications

Only if the feature remains in first-release scope, rehearse the proposed `watchlists`, `alert_rules`, and `alert_notifications` schema.

Required invariants:
- Every row is owned by a real Auth user.
- `user_id` is immutable after insert.
- A watchlist entry references exactly one of project or token (XOR).
- User A cannot read, modify or delete User B's watchlists or alert rules.
- Notification ownership matches the owner of the referenced alert rule, enforced with relational constraints or a trusted trigger.
- Users can update only notification `read_at`, not payload, ownership, delivery state or linked rule.
- Alert rule event types and JSON filter structures are validated.
- Alert delivery is a separate backend workflow; creating a rule must not imply that notifications are being delivered.

Tests:
- Create/read/update/delete own workspace rows.
- Cross-user SELECT/UPDATE/DELETE attempts affect zero rows or are denied.
- User A cannot create a notification for User B's rule.
- User A cannot change `user_id` after insert.
- A watchlist row with both targets or neither target is rejected.
- Only the intended read-state column is updatable by the owner.

### Workstream 5 — funding programmes and opportunities

Only if retained in first-release scope:
- Review the missing `funding_programmes` and `funding_opportunity_rounds` schema and foreign keys.
- Separate private source evidence, reviewer identities, internal terms notes and rights metadata from public programme fields.
- Public publication requires an explicit approved status and a complete parent/child publication gate.
- Confirm rights to republish programme descriptions, logos, eligibility details and deadlines.
- Prefer a public read model with an explicit field allowlist.

Tests:
- Draft/unverified records are not public.
- A published round cannot appear if its parent programme is unpublished.
- Internal evidence, reviewer identities and rights notes are not exposed.
- Ordinary users cannot create or publish opportunities.
- Staff can perform only permitted review transitions.
- Invalid state transitions are rejected.

### Workstream 6 — deployed Edge Function alignment

The deployed version-4 functions and reviewed repository source differ. Reconcile source before deploying anything.

For each collector:
- Record exact deployed source and checksum.
- Review the in-handler caller authorization and gateway `verify_jwt` behavior.
- Document the scheduler's actual invocation identity and authorization header contract.
- Confirm the function cannot be invoked by anonymous or ordinary authenticated users.
- Confirm service-role credentials remain server-side.
- Confirm provider keys are not logged or returned.
- Validate run lifecycle: one run row, bounded retry behavior, accurate completed/failed status and no duplicate side effects.
- Validate idempotent upserts against their unique conflict targets.
- Confirm raw payload retention, access restriction and retention policy.

Tests in staging:
- Authorized scheduler/test caller succeeds.
- Anonymous caller fails.
- Ordinary authenticated caller fails.
- Missing/invalid token fails.
- Replayed invocation does not create uncontrolled duplicates.
- Provider outage marks the run failed with sanitized error details.
- No production project or production provider account is contacted.

Do not assume that gateway JWT signature verification alone establishes service-role-only caller authorization.

### Workstream 7 — repository-only collector

Do not deploy `ingest-public-intelligence` as part of the ACL remediation.

Before a separate release:
- Add and validate the intended unique key for `ingestion_records` upsert conflict target, or change the upsert strategy.
- Design the missing sentiment schema and publication/read model if sentiment remains in scope.
- Confirm provider terms, attribution, caching and redistribution rights.
- Confirm each adapter's feature flag defaults to disabled unless explicitly approved.
- Rehearse duplicate ingestion, partial failures and provider rate limits.
- Verify service-role-only invocation and server-side secrets.

## 5. Cross-cutting security test matrix

| Actor | Public datasets | Unpublished source rows | Staff research writes | Own workspace | Other user's workspace | Backend ingestion |
|---|---|---|---|---|---|---|
| Anonymous | Approved read only | Denied | Denied | Denied | Denied | Denied |
| User A | Approved read only | Denied | Denied | Own rows only | Denied | Denied |
| User B | Approved read only | Denied | Denied | Own rows only | Denied | Denied |
| Staff C | Approved read only plus authorized staff views | Only approved staff scope | Approved operations | Own rows only unless explicit support role | Denied by default | No direct service-role key |
| Scheduler identity | No broad client surface | No broad client surface | No direct user impersonation | N/A | N/A | Only approved function invocation |
| service_role inside function | Server-side only | Backend operations needed by function | No generic user-facing CRUD | Backend-only | Backend-only | Narrow operational scope |

Staff C should not automatically gain access to user workspace content. Any support access requires a separate audited support role and explicit purpose limitation.

## 6. Automated test implementation

Implement repeatable tests in staging for:
- Catalog assertions: expected tables, columns, constraints, indexes, RLS enabled/forced state, policies and grants.
- Public API allowlist: expected anonymous SELECT succeeds; all mutation attempts fail.
- Column exposure: private fields cannot be selected through PostgREST, views, RPCs or alternate relationships.
- RLS isolation: User A versus User B.
- Staff authorization: ordinary users cannot call staff RPCs or mutate staff tables.
- Function invocation: anonymous/ordinary users rejected; authorized scheduler succeeds.
- Function idempotency: repeat the same fixture batch without duplicate records.
- UI smoke tests: each page loads and displays a deliberate empty/error state for deferred features.
- Regression tests: existing public dataset counts and collector write behavior remain sane in staging.

Every test must record:
- Actor identity/role.
- Request or SQL operation.
- Expected outcome.
- Actual outcome.
- Pass/fail.
- Relevant commit, schema migration and function checksum.

Never place tokens, passwords, JWTs or secret values in test output.

## 7. Rollback and stop conditions

Stop immediately if:
- Any staging connection string resolves to production.
- A test reveals anonymous access to private columns or unpublished rows.
- One test user can access another user's private workspace.
- A general authenticated user can self-assign staff privileges.
- A deployed function can be invoked by an unauthorized caller.
- A migration unexpectedly changes a default ACL globally or affects unrelated schemas/owners.
- The `ensure_rls` event trigger or `rls_auto_enable()` behavior changes unexpectedly.
- A migration drops/renames an existing production-facing column or relation without an approved application transition.
- Backup/restore verification fails.

Rollback only in the isolated staging project using a reviewed reverse migration or restoration of the verified staging backup. Do not attempt to use a production rollback as a substitute for staged validation.

## 8. Exit criteria for production-readiness review

The remediation is ready for a separate production approval only when:
- All required application smoke tests pass in staging.
- All anonymous, user-to-user, staff and backend authorization tests pass.
- Public columns and rows are explicitly allowlisted.
- All missing feature dependencies are either deliberately deferred or implemented and tested.
- The ingestion evidence mismatch is resolved.
- Edge Function source drift is reconciled and authorized invocation verified.
- Default ACL changes are proven schema-scoped and owner-correct.
- `ensure_rls` event-trigger behavior is preserved and tested.
- Staging backup restore and rollback have been rehearsed.
- A production migration sequence, exact SQL, expected catalog diff, monitoring plan and rollback plan are reviewed separately.
- The user explicitly approves a production change window and the exact proposed operations.

**Passing this plan does not itself authorize production execution.**

## 9. Audit inputs

This plan is based on:
- `docs/security/CONSOLIDATED-SECURITY-REMEDIATION-MIGRATION-DESIGN.md`
- `docs/security/FRONTEND-AND-EDGE-FUNCTION-DEPENDENCY-AUDIT-2026-12-03.md`
- `docs/security/LIVE-COLUMN-CONSTRAINT-RLS-COMPATIBILITY-AUDIT-2026-12-03.md`
- `docs/security/LIVE-SCHEMA-PRIVILEGE-INVENTORY-2026-12-03.md`
- `docs/security/TARGET-CLIENT-PRIVILEGE-MATRIX.md`

