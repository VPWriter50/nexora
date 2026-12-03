-- NEXORA in-app alert notifications
-- REVIEW ONLY. Apply after user-workspace.sql. No email/push delivery is configured.
begin;

create table if not exists public.alert_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_rule_id uuid not null references public.alert_rules(id) on delete cascade,
  event_key text not null,
  title text not null,
  message text not null,
  source_url text,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint alert_notifications_rule_event_unique unique (alert_rule_id, event_key)
);

create index if not exists alert_notifications_user_created_idx
  on public.alert_notifications(user_id, created_at desc);
create index if not exists alert_notifications_user_unread_idx
  on public.alert_notifications(user_id, created_at desc)
  where read_at is null;

alter table public.alert_notifications enable row level security;
drop policy if exists "Users read own alert notifications" on public.alert_notifications;
create policy "Users read own alert notifications"
  on public.alert_notifications for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Users mark own alert notifications read" on public.alert_notifications;
create policy "Users mark own alert notifications read"
  on public.alert_notifications for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.alert_notifications from anon, authenticated;
grant select on public.alert_notifications to authenticated;
grant update (read_at) on public.alert_notifications to authenticated;
grant select, insert on public.alert_notifications to service_role;

commit;

-- Verification: expected RLS=true, anon privileges=false, authenticated SELECT/UPDATE=true.
select c.relname as table_name, c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select,
  has_table_privilege('authenticated', c.oid, 'update') as authenticated_can_update,
  has_table_privilege('service_role', c.oid, 'insert') as service_role_can_insert
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname='alert_notifications';

select policyname, roles, cmd, qual, with_check
from pg_policies where schemaname='public' and tablename='alert_notifications'
order by policyname;

select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid='public.alert_notifications'::regclass
order by conname;
