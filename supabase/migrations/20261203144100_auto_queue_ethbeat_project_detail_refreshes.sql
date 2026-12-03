create or replace function public.enqueue_ethbeat_project_detail_tasks()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
 insert into public.ethbeat_project_detail_sync_queue(project_id,project_slug,project_name,detail_type)
 values (new.provider_project_id,new.project_slug,new.project_name,'contracts'),
        (new.provider_project_id,new.project_slug,new.project_name,'tokens')
 on conflict(project_id,detail_type) do update set
  project_slug=excluded.project_slug,project_name=excluded.project_name,
  status=case when public.ethbeat_project_detail_sync_queue.status in ('completed','not_available')
   and public.ethbeat_project_detail_sync_queue.completed_at < now()-interval '30 days' then 'queued'
   else public.ethbeat_project_detail_sync_queue.status end,
  next_attempt_at=case when public.ethbeat_project_detail_sync_queue.status in ('completed','not_available')
   and public.ethbeat_project_detail_sync_queue.completed_at < now()-interval '30 days' then now()
   else public.ethbeat_project_detail_sync_queue.next_attempt_at end,
  updated_at=now();
 return new;
end;
$$;
revoke all on function public.enqueue_ethbeat_project_detail_tasks() from public,anon,authenticated;
grant execute on function public.enqueue_ethbeat_project_detail_tasks() to service_role;
drop trigger if exists trg_enqueue_ethbeat_project_detail_tasks on public.ethbeat_project_snapshots;
create trigger trg_enqueue_ethbeat_project_detail_tasks after insert on public.ethbeat_project_snapshots
for each row execute function public.enqueue_ethbeat_project_detail_tasks();
update public.data_providers set notes='Public CROPS static catalogue (no API key or rate limit) plus rate-controlled per-project contracts/tokens endpoints. CROPS ratings are ETHBEAT assessments, not audits or certification. Contract/token enrichment is processed in small daily batches and automatically queues new projects; completed records are refreshed after 30 days. Attribution and provider caveats apply.',updated_at=now() where slug='l2beat';
update public.data_providers set notes='Public Hub GraphQL API. Official documentation states a default limit of 60 requests/minute. Sync captures a curated set of 19 major DAO spaces and up to 100 recent proposals across them per daily run; individual vote records are a separate targeted extension.',updated_at=now() where slug='snapshot_governance';