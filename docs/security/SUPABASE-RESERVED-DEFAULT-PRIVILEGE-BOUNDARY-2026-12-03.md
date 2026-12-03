# Supabase reserved default-privilege boundary — NEXORA

**Date:** 3 December 2026  
**Project:** `vbsfwjrezueougnjbtfe`  
**Branch:** `security/remediation-public-data-boundary`  
**Status:** Documentation and proposed-SQL correction only. No production database changes.

## Verified platform constraint

Supabase's Knowledge Base article, “Can't change the default privileges of supabase_admin in the public schema” (updated 4 November 2026), explicitly states that project owners cannot change `supabase_admin` default privileges. The hosted project's `postgres` role is not a member of `supabase_admin`; Supabase reserves memberships in this internal role. The Dashboard SQL Editor also executes as `postgres`, so it is not an alternate privileged path.

Do not attempt any of the following:
- `GRANT supabase_admin TO postgres`
- `SET ROLE supabase_admin`
- changing ownership or membership of Supabase-managed roles
- using undocumented platform/admin interfaces or credentials

These are unsupported and must not be used as remediation workarounds.

Reference: https://supabase.com/kb/troubleshooting/cant-change-the-default-privileges-of-supabase_admin-in-the-public-schema-448af9

## Proposed SQL correction

The proposed migration `supabase/proposed/public-client-acl-boundary-2026-12-03.sql` has been revised to:
- preflight only the supported `postgres` default-privilege execution context;
- revoke future table, sequence, and explicit function grants to API roles for objects created by `postgres` in `public`;
- remove all attempted `ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin` statements from both forward and rollback sections;
- explicitly document that platform-configured defaults for objects created by `supabase_admin` remain unchanged.

The correction does not change production ACLs, data, policies, RLS, Edge Functions, cron jobs, Vault secrets, or deployment configuration.

## Residual risk and scope

The existing catalog baseline showed schema-specific default privileges for `supabase_admin` in `public` that grant API roles access to future objects created by that owner. Supabase states these defaults cannot be modified by the project owner. The risk is therefore limited to future objects that the platform's internal `supabase_admin` role may create in `public`; it does not describe the current 23 application tables, which are owned by `postgres`.

The implicit PostgreSQL `PUBLIC EXECUTE` default for newly created functions is a separate issue. A schema-specific default ACL cannot cancel the global implicit PUBLIC grant. Any global revoke must be assessed owner-wide because it affects future functions created by that owner across schemas. The proposed migration does not claim to resolve this.

## Remaining gates before any production rollout

1. Rehearse the revised SQL and rollback in the existing disposable local database.
2. Verify the event trigger continues to invoke `public.rls_auto_enable()` after client EXECUTE is revoked.
3. Test anonymous REST reads for the exact four frontend column allowlists, and denial of unapproved columns and unrelated tables.
4. Test authenticated denial and both service-role ingestion workflows.
5. Confirm the live Cloudflare Pages asset matches the reviewed frontend source.
6. Capture fresh backups and pre/post ACL inventories.
7. Obtain explicit approval for the exact production migration after rehearsal results are reviewed.

**Current status:** Revised SQL is committed to the remediation branch. Production remains unchanged. Local rehearsal and all production release gates remain pending.
