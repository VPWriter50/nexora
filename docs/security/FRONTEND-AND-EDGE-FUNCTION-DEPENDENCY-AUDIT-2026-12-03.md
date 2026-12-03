# Frontend and Edge Function Dependency Audit — 3 December 2026

**Status:** read-only source review of the current security-remediation branch and connected Supabase project. No production SQL, data, grants, policies, functions, secrets, schedules or deployments were changed.

**Repository:** `VPWriter50/nexora`  
**Reviewed branch:** `security/remediation-public-data-boundary`  
**Supabase project:** `vbsfwjrezueougnjbtfe`

## 1. Executive findings

The application dependency map is now substantially clearer, but the security migration is **not ready for executable SQL**.

1. The public dashboard directly queries six relations. Four are in the current intended public dataset scope; `projects` has no anonymous SELECT policy, and `market_sentiment_snapshots` does not exist in the live database.
2. The authenticated research, portfolio and operations pages call `public.nexora_my_roles()`. The live database has no such function; the only public function found is `rls_auto_enable()`. Those pages cannot complete their role bootstrap against the current live schema.
3. The workspace page depends on `watchlists`, `alert_rules`, and `alert_notifications`, none of which currently exists.
4. The operations page depends on `funding_programmes` and `funding_opportunity_rounds`, neither of which currently exists.
5. The two deployed Edge Functions use the `service_role` key and write to core tables. Their deployed source differs from the reviewed repository source. The repository version adds an explicit service-role caller check; the deployed version does not contain that in-handler check.
6. The third function, `ingest-public-intelligence`, exists in the repository branch but is **not deployed** in the live project. It writes candidate records and sentiment snapshots, and must remain out of the production dependency set until its schema, security and deployment are separately approved.
7. The frontend uses a Supabase publishable key in the browser, not a service-role key. It accesses the Data API directly; the permission model must therefore be compatible with the exact page-level operations below.

## 2. Frontend dependency map

### 2.1 Public dashboard — `web/index.html`

The browser initializes Supabase JS with the project's publishable key and reads:

| Relation | Operation / selected fields | Current live status | Access implication |
|---|---|---|---|
| `tokens` | SELECT `id,name,symbol,blockchain,coingecko_id`, limit 1,000 | Exists | Public read is an intentional current data path; approve fields explicitly |
| `ecosystems` | SELECT `id,name,chain_id,token_symbol,gecko_id`, limit 1,000 | Exists | Existing anonymous SELECT policy |
| `token_market_snapshots` | SELECT token/price/market/volume/change/time fields, newest first, limit 1,500 | Exists | Existing anonymous SELECT policy; raw payload is not requested by this page |
| `ecosystem_metrics_snapshots` | SELECT ecosystem/metric/value/unit/time, filtered to `total_value_locked`, newest first, limit 4,000 | Exists | Existing anonymous SELECT policy; raw payload is not requested by this page |
| `projects` | SELECT id/name/sector/stage/status/risk/confidence, ordered by name, limit 500 | Exists | No anonymous SELECT policy was found; this dashboard query is expected to be denied by RLS until a deliberate public project publication model exists |
| `market_sentiment_snapshots` | SELECT sentiment index/classification/time/attribution, newest first, one row | **Missing** | Query cannot succeed until an approved table or replacement public read model is implemented |

The dashboard currently performs all six reads together with `Promise.all`. It treats an error in any of the first five relation queries as a page-level data connection failure. The sentiment query's error is not separately checked, but its relation is absent in production.

The dashboard does not call an Edge Function. Its project and market data access is direct browser-to-Data-API access.

### 2.2 Research desk — `web/research.html`

**Authentication and authorization**
- Uses Supabase Auth email OTP (`signInWithOtp`), `getSession`, `onAuthStateChange`, and `signOut`.
- Calls `db.rpc('nexora_my_roles')` during boot.
- The live database does not currently contain `nexora_my_roles()`; the page's role bootstrap therefore fails before the desk can be used.
- The role helper is part of the proposed `research-access.sql` design, not a live function.

**Reads**
- `projects`: id/name for form selectors.
- `research_sources`: source metadata.
- `evidence`: claim, verification status, evidence type, project and creation time.
- `research_reports`: title, summary, publication status and research type.
- `campaigns`: campaign name/type/status/confidence/project/participation URL.

**Writes**
- INSERT `research_sources`.
- INSERT `evidence`, initially `unverified`.
- INSERT `research_reports`, initially `draft`.
- INSERT `campaigns`, initially `unverified`.
- UPDATE `evidence.verification_status`.
- UPDATE `research_reports.publication_status`.
- UPDATE `campaigns.confidence_level`.

**Security consequence:** these are mixed research/editorial tables. They must not be made broadly writable or broadly readable to all authenticated users. Role checks in browser JavaScript are only UI controls; every write must be authorized by database RLS/column privileges or a narrow server-side operation.

### 2.3 Projects and funding — `web/portfolio.html`

**Authentication and authorization**
- Uses Auth email OTP/session handling.
- Calls `nexora_my_roles()`; this function is absent from live production.

**Reads**
- `projects`: project selectors and list.
- `tokens`: token selectors.
- `funding_rounds`: round, amount, valuation, announcement date, lead investor and status.
- `investors`: name/type/website/description.
- `token_unlocks`: token, date, amount, supply percentage, allocation and verification status.

**Writes**
- INSERT `projects`.
- INSERT `funding_rounds`.
- INSERT `investors`.
- INSERT `token_unlocks`.

The source uses the live table naming/column contract for these inspected forms. The corresponding tables exist, but ordinary authenticated access is not yet an approved policy. The page's role bootstrap currently blocks normal use.

### 2.4 Personal workspace — `web/watchlists.html`

**Authentication**
- Uses Auth session, email OTP and sign-out.
- Does not call `nexora_my_roles()`; it is intended for ordinary signed-in users.

**Reads**
- `watchlists`
- `alert_rules`
- `alert_notifications`
- `projects` and `tokens` for selectors.

**Writes**
- INSERT `watchlists` with `user_id` from the current session and exactly one project/token target.
- INSERT `alert_rules` with current `user_id`, event type and JSON filters.
- UPDATE `alert_notifications.read_at`.
- DELETE own watchlist item.
- DELETE own alert rule.

**Live dependency status:** `watchlists`, `alert_rules`, and `alert_notifications` are absent from production. Their proposed schema is in `supabase/proposed/user-workspace.sql` and `supabase/proposed/alert-notifications.sql`; neither proposal has been applied.

**Required controls before release:** owner-only RLS; immutable `user_id`; exactly-one-target XOR constraint for watchlists; strict event/filter validation; notification ownership tied to the referenced alert rule; column-level restriction of notification read-state updates; cross-user tests. Alert delivery/evaluation is not implemented merely because alert rules can be saved.

### 2.5 Ingestion and editorial operations — `web/ingestion.html`

**Authentication and authorization**
- Uses Auth session and `nexora_my_roles()`; the role RPC is absent from production.

**Reads**
- `data_providers`
- `ingestion_runs`
- `ingestion_records`
- `projects`
- `tokens`
- `funding_programmes`
- `funding_opportunity_rounds`

**Writes**
- INSERT `funding_opportunity_rounds`.
- UPDATE `funding_programmes.publication_status` and review/terms/display-rights fields.
- UPDATE `funding_opportunity_rounds` review/publication fields.
- INSERT `funding_programmes` from an accepted candidate.
- UPDATE `ingestion_records.processing_status`, processing notes, verification evidence URL and processed timestamp.

**Live dependency status:** `funding_programmes` and `funding_opportunity_rounds` are absent. The live project does contain `data_providers`, `ingestion_runs`, and `ingestion_records`.

The page does not invoke the new `ingest-public-intelligence` Edge Function in the inspected source. It is a staff review console for already-collected candidate rows; the collector itself is a separate backend deployment concern.

## 3. Deployed Edge Function dependency map

The live project reports exactly two active Edge Functions:

| Function | Deployed version | JWT verification | Deployed source SHA-256 |
|---|---:|---|---|
| `sync-defillama-chains` | 4 | true | `2a558f17c85ea94060e5a9ac8b822606953d9effab369f71765c849105ec6763` |
| `sync-coingecko-markets` | 4 | true | `59d96e8ab22ebe8ff40008586ba8090d6bdbd2e65b04c1b1153dd75ea53de6cb` |

### 3.1 `sync-defillama-chains` — deployed version 4

Uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` server-side.

| Relation | Operation | Purpose |
|---|---|---|
| `data_providers` | SELECT id by slug `defillama` | Resolve provider |
| `ingestion_runs` | INSERT then SELECT id | Create run record |
| `ecosystems` | UPSERT on `name`, SELECT id/name | Persist chain directory |
| `ecosystem_metrics_snapshots` | INSERT | Persist TVL observations and raw provider payload |
| `ingestion_runs` | UPDATE by run id | Mark completed or failed |

No client/browser service-role key is involved. The function writes provider raw payloads to `ecosystem_metrics_snapshots.raw_payload`; the public dashboard deliberately does not select that column.

### 3.2 `sync-coingecko-markets` — deployed version 4

Uses `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `COINGECKO_API_KEY` server-side.

| Relation | Operation | Purpose |
|---|---|---|
| `data_providers` | SELECT id by slug `coingecko` | Resolve provider |
| `ingestion_runs` | INSERT then SELECT id | Create run record |
| `tokens` | SELECT existing classification fields by `coingecko_id` | Preserve existing blockchain metadata |
| `tokens` | UPSERT on `coingecko_id`, SELECT id/coingecko id | Update token registry |
| `token_market_snapshots` | INSERT | Persist market observations and raw provider payload |
| `ingestion_runs` | UPDATE by run id | Mark completed or failed |

Again, raw payload is written by the server function but not requested by the public dashboard.

### 3.3 Deployed source versus repository source

Both deployed version-4 functions differ byte-for-byte from their same-named source files on the reviewed branch:

| Function | Deployed source bytes | Branch source bytes | Exact match |
|---|---:|---:|---|
| `sync-defillama-chains` | 6,350 | 7,416 | No |
| `sync-coingecko-markets` | 10,870 | 11,936 | No |

The reviewed branch source includes an explicit in-handler check of the bearer JWT's `role` claim and rejects callers unless the claim is `service_role`. The deployed source does not contain that check. Both deployments have gateway `verify_jwt=true`, but JWT signature verification alone should not be treated as an application-level service-role authorization rule.

**Security blocker:** do not assume the deployed functions have the branch's service-role-only caller restriction. Before any ACL reduction or function redeployment, decide whether scheduled invocation is the only intended caller, verify the scheduler's authorization mechanism, rehearse the branch version, and explicitly approve a separate deployment. No deployment was made during this audit.

## 4. Repository-only collector — not deployed

`supabase/functions/ingest-public-intelligence/index.ts` exists on the reviewed branch but was not returned by the live Edge Function inventory. It is not currently deployed.

Its database dependencies include:

- `data_providers`: UPSERT provider registry; SELECT provider ids/status; conditional UPDATE `is_active`.
- `ingestion_runs`: INSERT run; UPDATE completion; SELECT recent provider health.
- `ingestion_records`: UPSERT candidate batches on `run_id,provider_id,record_type,external_record_id`.
- `market_sentiment_snapshots`: UPSERT sentiment snapshots.

The last relation, `market_sentiment_snapshots`, is absent from the live database. The proposed ingestion schema must be reviewed before this function can run. The function's provider adapters and feature flags also have source-specific terms/attribution gates; disabled adapters must not be enabled merely to make a table populate.

The repository source contains an explicit service-role caller check. That code is not evidence of a deployed security control until separately deployed and verified.

## 5. Live schema compatibility snapshot

A read-only query against production confirmed the following requested dependencies:

**Present:** `projects`, `tokens`, `ecosystems`, `token_market_snapshots`, `ecosystem_metrics_snapshots`, `data_providers`, `ingestion_runs`, `ingestion_records`, `research_sources`, `evidence`, `research_reports`, `campaigns`, `funding_rounds`, `investors`, `token_unlocks`.

**Absent:** `market_sentiment_snapshots`, `watchlists`, `alert_rules`, `alert_notifications`, `funding_programmes`, `funding_opportunity_rounds`.

**Functions:** `nexora_my_roles()` is absent. `rls_auto_enable()` exists and remains the only matching public function. Preserve the existing `ensure_rls` event-trigger arrangement during all later work.

This is a compatibility inventory, not a full column-by-column validation of every query and form payload.

## 6. Security and migration implications

1. Do not blanket-revoke client privileges until the public dashboard's six reads have a deliberate disposition. Keep the four currently approved public datasets separate from project publication and sentiment feature work.
2. The dashboard's `projects` query is a live application dependency but has no anonymous policy today. Either remove/defer that query from the public page or design an explicit published-project read model. Do not make all project rows public as a shortcut.
3. Treat `market_sentiment_snapshots` as a future feature dependency, not an existing production relation. Create it only through a reviewed migration and expose only a narrow attributed read model if rights permit.
4. Keep the Auth research/portfolio/operations pages blocked until the private role registry, role helper, policies and real Auth identities have been designed and tested.
5. Keep workspace and funding-opportunity tables out of any immediate security migration unless their full schema, owner constraints, policies, and page workflows are rehearsed together.
6. Preserve service-role-only backend writes for the two deployed collectors. Never grant `service_role` to browser clients.
7. Resolve deployed-vs-repository Edge Function drift before treating GitHub as the authoritative deployable source. Capture the deployed source and compare it during release review.
8. The branch's proposed `ingest-public-intelligence` collector is not a live dependency yet. Do not deploy it as part of the database ACL change.

## 7. Required next gates

- [ ] Approve public dashboard behavior for `projects` (remove query or publish via explicit allowlist).
- [ ] Decide whether sentiment is in scope now; if yes, review and rehearse the table, ingestion and public read model together.
- [ ] Review exact column contracts and form payloads against the live schema for every existing table.
- [ ] Design and test the private role registry and `nexora_my_roles()` against real Auth identities.
- [ ] Rehearse workspace and funding-opportunity proposals in an isolated restored database.
- [ ] Verify scheduler invocation and service-role authorization for both deployed functions.
- [ ] Reconcile deployed Edge Function source with the repository and approve any redeployment separately.
- [ ] Re-run the application dependency tests after each staged security migration.

## 8. Source inventory and reviewed Git object identifiers

Reviewed branch files:

| File | Blob SHA |
|---|---|
| `web/index.html` | `6c9c8b5b28aad774822bb269953b052add3dbd07` |
| `web/research.html` | `00a40c791311f7bbdc7515c6f5496161096f5b2a` |
| `web/portfolio.html` | `f2281c0d8a9434554996cd753efdcffab3c351ab` |
| `web/watchlists.html` | `962b3c32ff3d1a31a8ded9244f33dc48ca5884d7` |
| `web/ingestion.html` | `808f0d5e6926241d8cc299fa8025722363076224` |
| `supabase/functions/sync-defillama-chains/index.ts` | `628b69d2bd67e951350dd4a33fbbb3db965201bf` |
| `supabase/functions/sync-coingecko-markets/index.ts` | `24e3eb5a045d1fc99572421064c159b42db083d1` |
| `supabase/functions/ingest-public-intelligence/index.ts` | `ff056b8c7a5e2d3a49dc4e0f5d7695f17d6adc7e` |

The audit is based on these source snapshots plus a read-only live relation/function existence query and the live Edge Function inventory/source. It does not assert that every page workflow has passed browser integration tests.
