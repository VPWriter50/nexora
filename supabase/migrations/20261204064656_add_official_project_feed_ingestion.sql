-- Official project announcements and release feed ingestion.
-- Feeds are stored for internal review only. No automatic project matching,
-- evidence verification, or public redistribution is enabled.

insert into public.data_providers
(name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values
('Official Project Feeds','official_project_feeds','Official project announcements and software releases','https://blog.ethereum.org/','https://github.com/ethereum/go-ethereum/releases.atom','public_rss_atom_internal_review',true,true,
'Curated official RSS/Atom feeds: Ethereum Foundation blog, Go Ethereum releases, and Agave releases. Poll every 30 minutes; store title, canonical source link, publication time and short internal review summary. No automatic project matching, evidence verification or public display. Attribution and redistribution terms are reviewed per source before any public use.')
on conflict(slug) do update set
 name=excluded.name,provider_type=excluded.provider_type,website_url=excluded.website_url,
 api_documentation_url=excluded.api_documentation_url,access_type=excluded.access_type,
 is_active=true,attribution_required=true,notes=excluded.notes,updated_at=now();

create table if not exists public.official_project_feed_registry (
 id uuid primary key default gen_random_uuid(),
 feed_name text not null,
 publisher text not null,
 feed_url text not null unique,
 feed_format text not null check (feed_format in ('rss','atom')),
 content_category text not null,
 ecosystem text,
 attribution_required boolean not null default true,
 usage_status text not null default 'internal_review_only',
 is_active boolean not null default true,
 last_fetched_at timestamptz,
 last_http_status integer,
 last_error text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.official_project_feed_items (
 id uuid primary key default gen_random_uuid(),
 feed_id uuid not null references public.official_project_feed_registry(id) on delete restrict,
 external_id text not null,
 title text not null,
 item_url text not null,
 published_at timestamptz,
 source_updated_at timestamptz,
 summary text,
 content_category text not null,
 review_status text not null default 'unreviewed' check (review_status in ('unreviewed','accepted_as_source','rejected','duplicate')),
 linked_project_id uuid references public.projects(id) on delete set null,
 raw_metadata jsonb not null default '{}'::jsonb,
 retrieved_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 unique(feed_id,external_id)
);
create index if not exists idx_official_feed_items_published on public.official_project_feed_items(published_at desc);
create index if not exists idx_official_feed_items_review on public.official_project_feed_items(review_status,published_at desc);
create index if not exists idx_official_feed_items_project on public.official_project_feed_items(linked_project_id,published_at desc);

alter table public.official_project_feed_registry enable row level security;
alter table public.official_project_feed_items enable row level security;
revoke all on public.official_project_feed_registry from public,anon,authenticated;
revoke all on public.official_project_feed_items from public,anon,authenticated;
grant select,insert,update,delete on public.official_project_feed_registry to service_role;
grant select,insert,update,delete on public.official_project_feed_items to service_role;

insert into public.official_project_feed_registry
(feed_name,publisher,feed_url,feed_format,content_category,ecosystem,attribution_required,usage_status)
values
('Ethereum Foundation Blog','Ethereum Foundation','https://blog.ethereum.org/en/feed.xml','rss','protocol_announcement','Ethereum',true,'internal_review_only'),
('Go Ethereum Releases','ethereum/go-ethereum maintainers','https://github.com/ethereum/go-ethereum/releases.atom','atom','software_release','Ethereum',true,'internal_review_only'),
('Agave Releases','anza-xyz/agave maintainers','https://github.com/anza-xyz/agave/releases.atom','atom','software_release','Solana',true,'internal_review_only')
on conflict(feed_url) do update set
 feed_name=excluded.feed_name,publisher=excluded.publisher,feed_format=excluded.feed_format,
 content_category=excluded.content_category,ecosystem=excluded.ecosystem,
 attribution_required=excluded.attribution_required,usage_status=excluded.usage_status,
 is_active=true,updated_at=now();

create or replace view public.v_official_project_feed_review_queue
with (security_invoker=true) as
select i.id,i.title,i.item_url,i.published_at,i.source_updated_at,i.summary,
 i.content_category,i.review_status,i.linked_project_id,
 f.feed_name,f.publisher,f.ecosystem,f.usage_status,f.attribution_required,
 i.retrieved_at
from public.official_project_feed_items i
join public.official_project_feed_registry f on f.id=i.feed_id
where i.review_status='unreviewed'
order by i.published_at desc nulls last,i.retrieved_at desc;

create or replace view public.v_official_project_feed_health
with (security_invoker=true) as
select f.id,f.feed_name,f.publisher,f.ecosystem,f.content_category,f.usage_status,
 f.is_active,f.last_fetched_at,f.last_http_status,f.last_error,
 count(i.id) filter(where i.published_at >= now()-interval '7 days') as items_last_7d,
 count(i.id) as total_items
from public.official_project_feed_registry f
left join public.official_project_feed_items i on i.feed_id=f.id
group by f.id;
revoke all on public.v_official_project_feed_review_queue from public,anon,authenticated;
revoke all on public.v_official_project_feed_health from public,anon,authenticated;
grant select on public.v_official_project_feed_review_queue to service_role;
grant select on public.v_official_project_feed_health to service_role;

do $$
declare v_job bigint;
begin
 select jobid into v_job from cron.job where jobname='nexora-official-project-feeds-every-30m';
 if v_job is null then
  perform cron.schedule('nexora-official-project-feeds-every-30m','*/30 * * * *',$job$
   select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='nexora_project_url') || '/functions/v1/sync-official-project-feeds',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth'),'apikey',(select decrypted_secret from vault.decrypted_secrets where name='nexora_scheduler_auth')),
    body := '{}'::jsonb,timeout_milliseconds := 90000
   );
  $job$);
 else
  perform cron.alter_job(v_job,schedule := '*/30 * * * *');
 end if;
end $$;
