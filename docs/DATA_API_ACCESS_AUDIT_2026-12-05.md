# NEXORA Frontend-to-Supabase Data API Access Audit

**Audit date:** 2026-12-05  
**Project:** `vbsfwjrezueougnjbtfe` (NEXORA, `ap-south-1`, PostgreSQL 17.12)  
**Scope:** Read-only comparison of current `index.html` Data API calls with live table/view grants, RLS policies, and view security options.  
**Change boundary:** No database, grant, policy, schema, Auth, ingestion, or deployment changes were made.

## Executive finding

**The current frontend query inventory and live database privileges do not align.** The public registry requests and authenticated research catalogue requests appear unable to complete under their intended API roles because required Data API privileges are absent.

This is a functional access blocker, not evidence of unauthorized access. The checks below show missing privileges, not a successful exploit or a live HTTP reproduction.

## 1. Frontend query inventory

The current frontend contains direct authenticated Supabase client queries to:

- `user_profiles`
- `user_watchlist_items`
- `research_notes`
- `v_research_project_catalog`
- `v_research_project_evidence`
- `v_research_project_funding`
- `v_research_project_founders`

The public registry loader uses direct REST requests for:

- `ecosystems`
- `tokens`

The authenticated catalogue views are defined over these underlying tables:

- `projects`
- `project_ecosystems`
- `ecosystems`
- `evidence`
- `research_sources`
- `funding_rounds`
- `funding_investors`
- `investors`
- `project_founders`
- `founders`

## 2. Confirmed privilege mismatch

A live read-only `has_table_privilege` check returned:

| Object group | Intended role | Required access | Current result |
|---|---|---|---|
| `ecosystems` | `anon` | SELECT | **Absent** |
| `tokens` | `anon` | SELECT | **Absent** |
| Four `v_research_project_*` views | `authenticated` | SELECT on views | Present |
| Ten underlying catalogue tables | `authenticated` | SELECT for invoker views | **Absent on all ten** |
| `research_notes` | `authenticated` | SELECT/INSERT/UPDATE/DELETE | Present |
| `user_watchlist_items` | `authenticated` | SELECT/INSERT/UPDATE/DELETE | Present |
| `user_profiles` | `authenticated` | SELECT/INSERT/UPDATE | Present |

The four catalogue views have both `security_invoker=true` and `security_barrier=true`. That is a sound view-security posture, but an invoker view checks the caller's permissions on underlying relations. Since the authenticated role currently lacks SELECT on the ten base tables, the view grants alone do not make those queries usable.

The `ecosystems` and `tokens` tables have RLS SELECT policies for `anon`, but the `anon` role currently lacks table SELECT privileges. RLS policies do not grant table access by themselves.

## 3. Private user-data controls

The three private tables have RLS enabled and ownership-scoped policies:

- `research_notes`: SELECT, INSERT, UPDATE and DELETE constrained by `auth.uid() = user_id`.
- `user_watchlist_items`: SELECT, INSERT, UPDATE and DELETE constrained by `auth.uid() = user_id`.
- `user_profiles`: SELECT, INSERT and UPDATE constrained by `auth.uid() = id`.

The UPDATE policies include both `USING` and `WITH CHECK`. The current privilege checks show the expected authenticated grants for the frontend operations. This is a source/catalogue-level review; it does not replace two-user runtime isolation tests.

## 4. RLS-enabled tables without policies

Supabase security findings reported 42 public tables with RLS enabled and no policies. A separate read-only privilege check found **zero** of those tables had anon or authenticated SELECT/INSERT/UPDATE/DELETE privileges.

That means the current state is restrictive rather than openly exposed through those roles. Do not add broad policies to clear the advisor finding; retain the closed posture unless a specific access requirement is approved.

## 5. Platform change relevant to this result

Supabase's October 30, 2026 rollout applies explicit Data API exposure requirements to existing projects. Grants and RLS are separate controls: grants decide whether a role can reach an object; RLS decides which rows it can access. The current missing privileges are consistent with this newer exposure model.

References:

- [Supabase: tables no longer exposed automatically](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)
- [Supabase: Securing your API](https://supabase.com/docs/guides/api/securing-your-api)
- [Supabase: Database views and security_invoker](https://supabase.com/docs/guides/database/views)
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 6. Recommended remediation sequence (not executed)

1. Decide explicitly whether public registry metadata in `ecosystems` and `tokens` is intended for anonymous browser access. If yes, approve the minimum required SELECT grants and retain the existing narrowly scoped anon SELECT RLS policies.
2. Decide whether all ten catalogue base tables are intended to be readable by authenticated catalogue users. If yes, approve minimum SELECT grants to `authenticated` on those exact base tables, retaining their current authenticated SELECT policies and the existing `security_invoker` views.
3. If any base table is not intended for authenticated readers, redesign that view's data contract rather than granting access indiscriminately or switching to a privileged view owner.
4. After an approved change, verify each query through the Data API using actual anon and authenticated sessions, test two distinct users, and re-run the privilege/policy inventory.

**Do not use a SECURITY DEFINER workaround or convert these views to owner-privileged views just to make the frontend work.** That would weaken the intended access boundary.

## 7. Audit limitations

- Database checks were read-only catalog/privilege queries; no end-user HTTP request was executed with a real anon or authenticated JWT.
- RLS policies were inspected, but two-account runtime behavior has not been tested.
- The Supabase security advisor also reports leaked-password protection disabled; that is a separate Auth setting and was not changed.
- The audit does not certify production readiness.

## Final status

**Access alignment: FAIL / remediation approval required.**  
**Private table RLS posture: structurally aligned; runtime verification pending.**  
**Unpolicyed RLS tables: no anon/authenticated CRUD grants detected.**  
**Database modifications: none.**

## 8. Prepared remediation SQL (not executed)

A narrowly scoped SQL proposal is now stored at `docs/PROPOSED_DATA_API_GRANTS_2026-12-05.sql`. It includes preflight checks, only the twelve role/table SELECT grants identified above, postflight assertions, a verification result set, and a manual rollback block.

**The SQL file is a proposal only. No grants were applied.** Execution requires explicit approval after reviewing the exact target list and confirming the intended public and authenticated data-access model.
