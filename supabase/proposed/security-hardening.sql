-- NEXORA proposed security hardening
-- REVIEW ONLY: do not execute on production until rehearsed on a restored database.
-- This script intentionally leaves service_role grants intact.

begin;

-- Remove direct Data API access from anonymous and signed-in client roles
-- across current public tables. The application currently has no approved
-- authenticated write workflow, so research/admin writes must remain server-side
-- until role policies are implemented and tested.
revoke all privileges on all tables in schema public from anon, authenticated;
revoke all privileges on all sequences in schema public from anon, authenticated;

-- Restore read-only access for the four explicitly public datasets.
grant select on table
  public.ecosystems,
  public.ecosystem_metrics_snapshots,
  public.tokens,
  public.token_market_snapshots
to anon, authenticated;

-- Match the RLS policies to the intended public read-only surface.
drop policy if exists "Public can read ecosystems" on public.ecosystems;
create policy "Public can read ecosystems"
  on public.ecosystems for select to anon, authenticated using (true);

drop policy if exists "Public can read ecosystem metrics" on public.ecosystem_metrics_snapshots;
create policy "Public can read ecosystem metrics"
  on public.ecosystem_metrics_snapshots for select to anon, authenticated using (true);

drop policy if exists "Public can read tokens" on public.tokens;
create policy "Public can read tokens"
  on public.tokens for select to anon, authenticated using (true);

drop policy if exists "Public can read token market snapshots" on public.token_market_snapshots;
create policy "Public can read token market snapshots"
  on public.token_market_snapshots for select to anon, authenticated using (true);

-- Prevent new postgres-owned public objects from becoming reachable by client roles.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from PUBLIC, anon, authenticated;

-- Supabase-managed objects may be created by supabase_admin rather than postgres.
-- Revoke the same inherited client grants for that owner as well.
alter default privileges for role supabase_admin in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role supabase_admin in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role supabase_admin in schema public
  revoke execute on functions from PUBLIC, anon, authenticated;

-- PostgreSQL's global default function ACL includes EXECUTE for PUBLIC.
-- A schema-specific REVOKE cannot cancel a privilege inherited from the global
-- default. Remove the global default for postgres-owned functions only. Do not
-- change supabase_admin's global defaults here: that owner may create
-- Supabase-managed functions outside public, and a global change could break
-- managed services. The schema-specific supabase_admin defaults above are
-- defensive but do not cancel global PUBLIC EXECUTE; every future
-- supabase_admin-owned public function therefore needs an explicit per-function
-- ACL review/revoke before it is exposed or used by the Data API.
alter default privileges for role postgres
  revoke execute on functions from PUBLIC, anon, authenticated;

-- Public-schema functions are not automatically safe Data API endpoints.
-- Remove inherited and direct API execution from every existing public function.
-- Later migrations explicitly re-grant only the required authenticated RPC
-- (public.nexora_my_roles); trigger/event-trigger functions remain non-callable.
-- Keep the RLS event trigger itself in place.
revoke execute on all functions in schema public from PUBLIC, anon, authenticated;

commit;

-- Verification (run after the migration in a disposable/restored database):
-- 1. Confirm RLS remains enabled for all public tables:
-- select count(*) as public_tables,
--        count(*) filter (where c.relrowsecurity) as rls_enabled
-- from pg_class c join pg_namespace n on n.oid=c.relnamespace
-- where n.nspname='public' and c.relkind in ('r','p');
--
-- 2. Confirm exactly the intended public read policies exist:
-- select tablename, policyname, roles, cmd, qual
-- from pg_policies where schemaname='public' order by tablename, policyname;
--
-- 3. Confirm the RLS event trigger remains enabled:
-- select evtname, evtenabled, evtevent
-- from pg_event_trigger where evtname='ensure_rls';
--
-- 4. Create a disposable public table as postgres and verify RLS is enabled,
-- then drop it. Do not use a production business table for this test.
--
-- 5. Confirm anon/authenticated have SELECT only on the four approved tables,
-- and no privileges on other public tables. Confirm service_role still has
-- the permissions required by the two ingestion functions.
