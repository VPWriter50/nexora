# NEXORA Research Intelligence Integration Review — 2026-12-05

Status: authenticated research catalogue access verified at schema/grant/policy level; no production changes.
Branch: `design/a-to-z-intelligence-ux`.

## Decision

The existing authenticated research catalogue is the safest currently available product-data vertical slice. Its four frontend queries match four live, `security_invoker=true` and `security_barrier=true` views, and the `authenticated` role has SELECT on those views and their required underlying research tables under authenticated read policies.

No new grant or policy is needed for the current four-view catalogue integration based on the inspected metadata. This is a metadata-level access review; a real signed-in browser session is still required to prove end-to-end behavior.

## Verified access and inventory

| View | Rows at audit time | Authenticated SELECT | View security |
|---|---:|---|---|
| `v_research_project_catalog` | 363 | Yes | `security_invoker=true`, `security_barrier=true` |
| `v_research_project_evidence` | 572 | Yes | `security_invoker=true`, `security_barrier=true` |
| `v_research_project_funding` | 4 | Yes | `security_invoker=true`, `security_barrier=true` |
| `v_research_project_founders` | 2 | Yes | `security_invoker=true`, `security_barrier=true` |
| `v_research_project_metrics` | 255 | No | `security_invoker=true` |
| `v_project_research_quality` | 363 | No | `security_invoker=true` |

The first four are the current frontend's research-catalogue reads. The latter two are not currently authorized for the authenticated client.

Underlying research tables `projects`, `research_sources`, `evidence`, `funding_rounds`, `founders`, and `investors` each have an authenticated SELECT policy using `true`, and SELECT grants for `authenticated`. None of those tables grants SELECT to `anon`. The catalogue's sign-in requirement is therefore consistent with the inspected access model.

## Existing frontend behavior

The feature-branch `loadResearchCatalog()` reads:
- `v_research_project_catalog` (ordered by project name)
- `v_research_project_evidence` (newest records, capped at 1,000)
- `v_research_project_funding` (ordered by announced date)
- `v_research_project_founders` (ordered by founder name)

The current renderer:
- supports text search, sector and status filters;
- shows project, evidence, verified-claim and funding counts;
- derives source-check freshness from evidence retrieval timestamps;
- filters source links through `safeResearchUrl()`;
- distinguishes project status, stage and confidence level;
- shows verified versus total evidence counts;
- explicitly withholds TVL pending provider display/redistribution permission;
- preserves cached successful catalogue data if a refresh fails;
- checks request/session generation to avoid applying stale responses after account changes.

The frontend's 1,000-row evidence cap is a deliberate bounded request, but it means evidence-based global counts and per-project totals should not be assumed complete if the evidence view grows beyond that cap. Prefer server-side aggregates or pagination before the evidence corpus exceeds the limit.

## Data coverage caveats

- Funding view: 4 rows only; funding coverage is sparse.
- Founder view: 2 rows only; do not imply comprehensive founder coverage.
- Metrics view: 255 rows, but the authenticated client does not have SELECT on the view.
- Metrics view definition returns latest `total_value_locked` by project from `project_metrics_snapshots`; the view's presence and row count do not grant the client access or prove provider display rights.
- Project research quality view is not accessible to the authenticated client.
- No anonymous access is granted to the inspected research views/tables. Do not weaken the sign-in boundary without an explicit security/product decision.

## Recommended next improvements (no production mutation in this review)

1. Keep the four-view authenticated catalogue as the current research MVP.
2. Add cursor/range pagination for evidence and ensure global counts are not calculated from a truncated subset.
3. In project detail, show source title/URL, provider/source identity, retrieved timestamp, verification status and the claim supported; preserve a visible distinction between verified and unverified evidence.
4. Keep funding/founder sections coverage-aware and show explicit empty states when no records exist.
5. Keep TVL withheld until provider commercial display/redistribution rights and a safe server-side access route are approved.
6. Do not add `v_research_project_metrics` or `v_project_research_quality` to browser queries unless an authorized project owner reviews the view definitions, underlying RLS/grants and intended disclosure.
7. Validate signed-out, authenticated, expired-session, account-switch and network-error cases in a real browser session.

## Explicit non-actions

No schema, grants, RLS policies, views, Edge Functions, secrets, ingestion, provider configuration or Cloudflare deployment were changed. No new client queries were added. This document records the currently safe authenticated integration boundary.


## Follow-up implementation — 2026-12-05

The authenticated frontend now retrieves the evidence view in deterministic 500-row pages rather than applying a hard 1,000-row client limit. Pagination uses `.range()` and stable ordering by project, retrieval timestamp, and claim text. The request checks the existing auth-session/request generation before each page so a stale user session does not continue fetching. The catalogue status reports the number of evidence records loaded, project cards show loaded evidence coverage and verified versus pending/unverified counts, and the project profile explicitly describes an empty evidence set as a coverage gap.

This is still a frontend-only change against the already-readable authenticated view. No new view, grant, policy, database object, or production setting was changed. The UI totals are totals for the evidence rows successfully paged from that view; they are not an independent database-wide aggregate. Browser runtime and mobile QA remain outstanding.
