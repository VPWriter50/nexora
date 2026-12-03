# NEXORA public API contract and default-privilege clarification

**Date:** 3 December 2026  
**Project:** `vbsfwjrezueougnjbtfe`  
**Repository source reviewed:** `main:index.html`  
**Status:** Read-only evidence update. No production changes.

## Correction to earlier dependency notes

The current `main` branch `index.html` was fetched and inspected directly. Its active database loader makes exactly four REST reads:
- `ecosystems`
- `ecosystem_metrics_snapshots`
- `tokens`
- `token_market_snapshots`

The current HTML does **not** query `projects` and does **not** reference `market_sentiment_snapshots`. Project discovery cards are currently held in a local JavaScript array and locally saved browser state. Accordingly, the earlier compatibility statement that the current homepage reads `projects` and the absent `market_sentiment_snapshots` is not supported by the current `main:index.html` source and should not be used as a production rollout blocker.

The deployed Cloudflare asset should still be smoke-tested against the exact source revision before rollout; GitHub main is not proof that the live Pages deployment is byte-for-byte current.

The current HTML uses the project's publishable key, not a service-role key. The key is a browser identifier and is not treated as a secret. No key value is reproduced here.

## Exact REST select contract from current frontend

The browser explicitly selects these columns:

| Table | Columns selected by current frontend |
|---|---|
| `ecosystems` | `id, name, category, gecko_id, token_symbol` |
| `ecosystem_metrics_snapshots` | `ecosystem_id, metric_name, metric_value, metric_unit, observed_at` |
| `tokens` | `id, name, symbol, blockchain, listing_status, coingecko_id, circulating_supply, official_reported_circulating_supply, adjusted_circulating_supply, adjusted_supply_status, supply_methodology, supply_observed_at` |
| `token_market_snapshots` | `token_id, price_usd, market_cap_usd, volume_24h_usd, price_change_24h_percent, circulating_supply, total_supply, max_supply, observed_at` |

These four tables currently have 10, 9, 20 and 13 columns respectively. A table-level SELECT grant exposes all columns allowed by row policies, including fields the current frontend does not request. In particular, the two snapshot tables contain `raw_payload`; `tokens` contains contract/platform/tokenomics metadata. The next ACL design should therefore use **column-level SELECT grants**, not table-level SELECT, for anon.

Recommended anon column grant allowlist is exactly the four lists above. Do not grant anon table-level SELECT. Preserve the four existing SELECT policies and their row predicates in the first ACL stage. Test PostgREST's explicit-column requests and ensure `select=*` is denied because unapproved columns have no SELECT privilege.

No direct authenticated table access is required by the current `main:index.html` prototype. The prototype has no signed-in user data workflow. Revoke authenticated direct privileges from the 23 public base tables only after confirming there is no separately deployed client bundle or other active client using them.

## Default ACL clarification

A fresh query of `pg_default_acl` found no global default ACL rows (namespace 0) for either `postgres` or `supabase_admin`. The broad defaults previously identified are schema-specific to `public`.

Important PostgreSQL behavior: per-schema default privileges are additive to global defaults; a schema-specific REVOKE cannot cancel a privilege granted by global defaults. Functions have an implicit default PUBLIC EXECUTE baseline unless it is revoked globally for the object owner. Therefore, the public-schema default function ACL entries alone do not prove that PUBLIC EXECUTE is absent for future functions.

Before preparing final SQL:
1. Evaluate effective default function privileges, including implicit PUBLIC EXECUTE, for functions created by both owners.
2. Decide whether to revoke global default PUBLIC EXECUTE for each owner. This affects future functions created by that owner across schemas, not only `public`; inspect Supabase platform implications first.
3. Remove schema-specific future table and sequence grants to anon/authenticated/service_role for both owners, then add back only explicitly required service-role defaults if justified.
4. Do not change defaults for unrelated Supabase-managed owners.

The current global ACL query returned no rows, but that is not equivalent to proving the effective default PUBLIC EXECUTE baseline is absent.

## Current security findings

The current Supabase security checks report:
- One SECURITY DEFINER function callable by anon: `public.rls_auto_enable()`.
- One SECURITY DEFINER function callable by authenticated: the same function.
- Nineteen public tables with RLS enabled and no policies (these are currently inaccessible through normal RLS row evaluation, but broad table ACLs remain an unnecessary grant surface).
- Eight unindexed foreign keys and nine unused-index notices; these are performance findings and are not part of the access-control migration.

Other SECURITY DEFINER functions are in platform schemas (`pgbouncer`, `storage`, `vault`) and have restricted grantees. Do not alter their ACLs as part of NEXORA's public-schema remediation.

## Revised safe first-stage target

1. Keep the four existing anon SELECT policies unchanged.
2. Revoke anon table-level privileges across the 23 public base tables.
3. Grant anon SELECT only on the explicit frontend column allowlists above for the four published datasets.
4. Revoke authenticated direct privileges on all 23 public base tables; no current prototype feature requires signed-in table access.
5. Keep service_role privileges unchanged in this stage; the two scheduled ingestion functions depend on six tables and additional service workflows have not been fully excluded.
6. Revoke client EXECUTE on `public.rls_auto_enable()` only after confirming the event trigger still invokes it successfully. Preserve function body, owner, SECURITY DEFINER, fixed search_path, and trigger configuration.
7. Correct future-table and future-sequence defaults for both `postgres` and `supabase_admin`; treat function PUBLIC EXECUTE defaults as a separate owner-wide decision.
8. Preserve public schema USAGE, all RLS flags, existing policies, cron schedules, Vault secrets, deployed functions and application data.

## Remaining verification gates

- Verify deployed Cloudflare Pages HTML matches the reviewed source contract.
- Confirm no alternate deployed client uses authenticated table access.
- Run anon PostgREST tests for the four approved explicit column selections and denied unapproved columns / other tables.
- Run authenticated denial tests.
- Run service-role ingestion tests for both providers.
- Test `rls_auto_enable()` RPC denial and event-trigger execution.
- Rehearse forward SQL and rollback in the existing disposable local rehearsal database.
- Capture a fresh backup and exact pre/post ACL/default ACL inventories before any production change.

No production SQL or configuration was changed during this review.


## Execution-context blocker discovered during migration preparation

The Supabase SQL execution connection reports:
- `current_user = postgres`
- `postgres.rolsuper = false`
- `pg_has_role(current_user, 'postgres', 'MEMBER') = true`
- `pg_has_role(current_user, 'supabase_admin', 'MEMBER') = false`

PostgreSQL only permits `ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin` to a superuser or a member of `supabase_admin`. The current connector SQL context satisfies neither condition. The staged SQL now has a preflight guard that aborts before any change if the executing role cannot manage both owners' defaults. This avoids a partially applied migration.

This is a real operational blocker, not a syntax issue. Do not try to work around it by changing role membership, ownership, or Supabase platform roles. A supported privileged execution path for the `supabase_admin` defaults must be established before the combined migration can run. If no such path is available to the project owner, the remediation must be redesigned to leave those defaults explicitly documented as residual risk rather than falsely claiming full closure.

The SQL connection's current user is also not a superuser, so it must not be assumed that an SQL script that succeeds for `postgres` can manage platform-owned defaults.

## Function-default residual risk

The staged first-stage SQL removes explicit schema-specific EXECUTE defaults for anon/authenticated/service_role but deliberately does not revoke the implicit global default PUBLIC EXECUTE for newly created functions. PostgreSQL's per-schema default ACL cannot cancel the global PUBLIC default. Revoking that baseline requires a global default-privilege change for each owner and can affect functions created by that owner in other schemas. This remains a separate design and platform-compatibility gate; the staged migration does not claim to solve it.
