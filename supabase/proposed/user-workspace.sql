-- NEXORA persistent user workspace
-- REVIEW ONLY. Apply after security-hardening.sql and research-access.sql.
-- Adds per-user watchlists and alert-rule storage; it does not deliver alerts.
begin;

create table if not exists public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  token_id uuid references public.tokens(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint watchlists_target_check
    check (project_id is not null or token_id is not null)
);

create unique index if not exists watchlists_user_project_unique
  on public.watchlists(user_id, project_id)
  where project_id is not null;
create unique index if not exists watchlists_user_token_unique
  on public.watchlists(user_id, token_id)
  where token_id is not null;
create index if not exists watchlists_user_created_idx
  on public.watchlists(user_id, created_at desc);

create table if not exists public.alert_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  filters jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists alert_rules_user_enabled_idx
  on public.alert_rules(user_id, enabled, created_at desc);

alter table public.watchlists enable row level security;
alter table public.alert_rules enable row level security;

drop policy if exists "Users manage own watchlists" on public.watchlists;
create policy "Users manage own watchlists"
  on public.watchlists for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own alert rules" on public.alert_rules;
create policy "Users manage own alert rules"
  on public.alert_rules for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.watchlists, public.alert_rules from anon;
grant select, insert, update, delete
  on public.watchlists, public.alert_rules to authenticated;

commit;

-- Verification
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('watchlists', 'alert_rules')
order by c.relname;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('watchlists', 'alert_rules')
order by tablename, policyname;
