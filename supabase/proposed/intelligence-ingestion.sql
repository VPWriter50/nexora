-- NEXORA public intelligence ingestion foundation
-- REVIEW ONLY. Do not apply to production until rehearsed against a restored backup.
-- Preserve one observation per source record per run. This is intentionally
-- run-scoped: it retains history across later runs instead of overwriting it.
begin;

-- Persist the primary-source URL that an analyst used to corroborate a candidate.
alter table public.ingestion_records
  add column if not exists verification_evidence_url text;

do $
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ingestion_records_verification_evidence_https_check'
      and conrelid = 'public.ingestion_records'::regclass
  ) then
    alter table public.ingestion_records
      add constraint ingestion_records_verification_evidence_https_check
      check (verification_evidence_url is null or verification_evidence_url ~ '^https://[^[:space:]]+
do $$
begin
  if exists (
    select 1
    from public.ingestion_records
    where run_id is not null
      and provider_id is not null
      and external_record_id is not null
    group by run_id, provider_id, record_type, external_record_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate ingestion_records natural keys exist; reconcile them before creating the unique index.';
  end if;
end
$;

-- Enforce evidence and an explanatory analyst note for all newly accepted
-- candidates. NOT VALID preserves legacy rows for review while enforcing
-- the rule on future inserts/updates.
do $
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ingestion_records_accepted_requires_evidence_check'
      and conrelid = 'public.ingestion_records'::regclass
  ) then
    alter table public.ingestion_records
      add constraint ingestion_records_accepted_requires_evidence_check
      check (
        processing_status <> 'accepted'
        or (
          verification_evidence_url is not null
          and verification_evidence_url ~ '^https://[^[:space:]]+
  on public.ingestion_records(run_id, provider_id, record_type, external_record_id);

create index if not exists ingestion_records_status_collected_idx
  on public.ingestion_records(processing_status, collected_at desc);

create index if not exists ingestion_records_type_collected_idx
  on public.ingestion_records(record_type, collected_at desc);

-- Register additional discovery sources. These are source records, not a claim
-- that every endpoint is cleared for commercial redistribution.
insert into public.data_providers
  (name, slug, provider_type, website_url, api_documentation_url,
   access_type, is_active, attribution_required, notes)
values
  ('Ethereum Chain Registry', 'ethereum-chain-registry', 'EVM chain metadata and RPC/explorer directory',
   'https://chainid.network/', 'https://github.com/ethereum-lists/chains',
   'public_static_mit', true, true,
   'Open chain metadata registry under MIT licence. Preserve licence notice. RPC endpoints are stored as unverified references and must not be auto-trusted.'),
  ('Binance Public Market Data', 'binance-public', 'Centralized exchange spot market data',
   'https://www.binance.com/', 'https://developers.binance.com/en/docs/products/spot/rest-api',
   'public_no_key_terms_review', false, true,
   'Public market-data-only API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Kraken Public Market Data', 'kraken-public', 'Centralized exchange spot market data',
   'https://www.kraken.com/', 'https://docs.kraken.com/api/docs/rest-api/get-ticker-information',
   'public_no_key_terms_review', false, true,
   'Public ticker API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Ethereum Foundation Blog', 'ethereum-foundation-blog', 'Official protocol research and ecosystem announcements',
   'https://blog.ethereum.org/', 'https://blog.ethereum.org/en/feed.xml',
   'public_rss_primary_source_terms_review', true, true,
   'Official RSS feed. Candidate announcements only; review source terms, classify each event and verify material claims before publication.'),
  ('Alternative.me', 'alternative-me', 'Crypto market sentiment',
   'https://alternative.me/crypto/fear-and-greed-index/', 'https://alternative.me/crypto/api/',
   'public_no_key_commercial_with_attribution', true, true,
   'Commercial use allowed when source attribution is displayed next to the index. Attribute as Data from alternative.me.'),
  ('GeckoTerminal', 'geckoterminal', 'On-chain DEX pools and token discovery',
   'https://www.geckoterminal.com/', 'https://api.geckoterminal.com/docs/index.html',
   'public_beta_terms_review', false, true,
   'Public API is beta and rate-limited. Disabled until endpoint terms and intended display/redistribution are reviewed.'),
  ('Blockscout', 'blockscout', 'Open blockchain explorer and indexed chain data',
   'https://www.blockscout.com/', 'https://docs.blockscout.com/devs/apis',
   'public_api_per_instance', false, true,
   'API availability, attribution and limits vary by explorer instance and chain. Enable per approved instance.'),
  ('Etherscan', 'etherscan', 'Multichain explorer and contract intelligence',
   'https://etherscan.io/', 'https://docs.etherscan.io/',
   'free_api_key_chain_limited', false, true,
   'Free access is chain- and endpoint-limited; require server-side key and verify current chain eligibility.'),
  ('CoinPaprika', 'coinpaprika', 'Crypto asset metadata and market reference',
   'https://coinpaprika.com/', 'https://docs.coinpaprika.com/',
   'free_personal_use_only', false, true,
   'Free API is personal-use only. Do not use as a commercial customer-facing data source without an appropriate licence.'),
  ('CoinLore', 'coinlore', 'Crypto asset market reference',
   'https://www.coinlore.com/', 'https://www.coinlore.com/cryptocurrency-data-api',
   'public_api_terms_review', false, true,
   'Candidate source only. Verify current terms, coverage, freshness and redistribution rights before enabling.'),
  ('Mempool.space', 'mempool-space', 'Bitcoin mempool and fee intelligence',
   'https://mempool.space/', 'https://mempool.space/docs/api',
   'public_api_terms_review', false, true,
   'Public Bitcoin data API. Review service limits, acceptable use and attribution before production ingestion.'),
  ('DEX Screener', 'dexscreener', 'DEX pair, token profile and liquidity discovery',
   'https://dexscreener.com/', 'https://docs.dexscreener.com/api/reference',
   'public_api_terms_review', false, true,
   'Public endpoints documented with per-endpoint rate limits. Kept disabled pending terms and redistribution review.')
on conflict (slug) do nothing;

-- Publicly displayable Alternative.me sentiment is materialized separately
-- from the staff-only candidate inbox so the dashboard does not call the provider
-- on every visitor page load.
create table if not exists public.market_sentiment_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  sentiment_index smallint not null check (sentiment_index between 0 and 100),
  classification text not null,
  observed_at timestamptz not null,
  source_url text not null,
  attribution text not null default 'Data from alternative.me',
  raw_payload jsonb,
  collected_at timestamptz not null default now(),
  constraint market_sentiment_provider_observation_unique unique (provider_id, observed_at)
);

create index if not exists market_sentiment_observed_idx
  on public.market_sentiment_snapshots(observed_at desc);

alter table public.market_sentiment_snapshots enable row level security;
drop policy if exists "Public read market sentiment" on public.market_sentiment_snapshots;
create policy "Public read market sentiment"
  on public.market_sentiment_snapshots for select to anon, authenticated
  using (true);

revoke insert, update, delete on public.market_sentiment_snapshots from anon, authenticated;
grant select on public.market_sentiment_snapshots to anon, authenticated;
grant select, insert, update on public.market_sentiment_snapshots to service_role;

commit;

-- Verification: natural-key duplicates must be zero; RLS must remain enabled.
select count(*) as duplicate_run_record_groups
from (
  select provider_id, record_type, external_record_id
  from public.ingestion_records
  where run_id is not null and provider_id is not null and external_record_id is not null
  group by run_id, provider_id, record_type, external_record_id
  having count(*) > 1
) d;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname='public' and c.relname in ('ingestion_records','market_sentiment_snapshots');

select count(*) as accepted_without_primary_evidence
from public.ingestion_records
where processing_status = 'accepted'
  and (verification_evidence_url is null or verification_evidence_url !~ '^https://[^[:space:]]+

select slug, name, access_type, is_active, attribution_required
from public.data_providers
where slug in ('defillama','github','alternative-me','ethereum-chain-registry','binance-public','kraken-public','geckoterminal','blockscout','etherscan',
               'coinpaprika','coinlore','mempool-space','dexscreener')
order by slug;
);
  end if;
end
$;

do $$
begin
  if exists (
    select 1
    from public.ingestion_records
    where run_id is not null
      and provider_id is not null
      and external_record_id is not null
    group by run_id, provider_id, record_type, external_record_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate ingestion_records natural keys exist; reconcile them before creating the unique index.';
  end if;
end
$$;

create unique index if not exists ingestion_records_run_provider_type_external_uidx
  on public.ingestion_records(run_id, provider_id, record_type, external_record_id);

create index if not exists ingestion_records_status_collected_idx
  on public.ingestion_records(processing_status, collected_at desc);

create index if not exists ingestion_records_type_collected_idx
  on public.ingestion_records(record_type, collected_at desc);

-- Register additional discovery sources. These are source records, not a claim
-- that every endpoint is cleared for commercial redistribution.
insert into public.data_providers
  (name, slug, provider_type, website_url, api_documentation_url,
   access_type, is_active, attribution_required, notes)
values
  ('Ethereum Chain Registry', 'ethereum-chain-registry', 'EVM chain metadata and RPC/explorer directory',
   'https://chainid.network/', 'https://github.com/ethereum-lists/chains',
   'public_static_mit', true, true,
   'Open chain metadata registry under MIT licence. Preserve licence notice. RPC endpoints are stored as unverified references and must not be auto-trusted.'),
  ('Binance Public Market Data', 'binance-public', 'Centralized exchange spot market data',
   'https://www.binance.com/', 'https://developers.binance.com/en/docs/products/spot/rest-api',
   'public_no_key_terms_review', false, true,
   'Public market-data-only API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Kraken Public Market Data', 'kraken-public', 'Centralized exchange spot market data',
   'https://www.kraken.com/', 'https://docs.kraken.com/api/docs/rest-api/get-ticker-information',
   'public_no_key_terms_review', false, true,
   'Public ticker API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Ethereum Foundation Blog', 'ethereum-foundation-blog', 'Official protocol research and ecosystem announcements',
   'https://blog.ethereum.org/', 'https://blog.ethereum.org/en/feed.xml',
   'public_rss_primary_source_terms_review', true, true,
   'Official RSS feed. Candidate announcements only; review source terms, classify each event and verify material claims before publication.'),
  ('Alternative.me', 'alternative-me', 'Crypto market sentiment',
   'https://alternative.me/crypto/fear-and-greed-index/', 'https://alternative.me/crypto/api/',
   'public_no_key_commercial_with_attribution', true, true,
   'Commercial use allowed when source attribution is displayed next to the index. Attribute as Data from alternative.me.'),
  ('GeckoTerminal', 'geckoterminal', 'On-chain DEX pools and token discovery',
   'https://www.geckoterminal.com/', 'https://api.geckoterminal.com/docs/index.html',
   'public_beta_terms_review', false, true,
   'Public API is beta and rate-limited. Disabled until endpoint terms and intended display/redistribution are reviewed.'),
  ('Blockscout', 'blockscout', 'Open blockchain explorer and indexed chain data',
   'https://www.blockscout.com/', 'https://docs.blockscout.com/devs/apis',
   'public_api_per_instance', false, true,
   'API availability, attribution and limits vary by explorer instance and chain. Enable per approved instance.'),
  ('Etherscan', 'etherscan', 'Multichain explorer and contract intelligence',
   'https://etherscan.io/', 'https://docs.etherscan.io/',
   'free_api_key_chain_limited', false, true,
   'Free access is chain- and endpoint-limited; require server-side key and verify current chain eligibility.'),
  ('CoinPaprika', 'coinpaprika', 'Crypto asset metadata and market reference',
   'https://coinpaprika.com/', 'https://docs.coinpaprika.com/',
   'free_personal_use_only', false, true,
   'Free API is personal-use only. Do not use as a commercial customer-facing data source without an appropriate licence.'),
  ('CoinLore', 'coinlore', 'Crypto asset market reference',
   'https://www.coinlore.com/', 'https://www.coinlore.com/cryptocurrency-data-api',
   'public_api_terms_review', false, true,
   'Candidate source only. Verify current terms, coverage, freshness and redistribution rights before enabling.'),
  ('Mempool.space', 'mempool-space', 'Bitcoin mempool and fee intelligence',
   'https://mempool.space/', 'https://mempool.space/docs/api',
   'public_api_terms_review', false, true,
   'Public Bitcoin data API. Review service limits, acceptable use and attribution before production ingestion.'),
  ('DEX Screener', 'dexscreener', 'DEX pair, token profile and liquidity discovery',
   'https://dexscreener.com/', 'https://docs.dexscreener.com/api/reference',
   'public_api_terms_review', false, true,
   'Public endpoints documented with per-endpoint rate limits. Kept disabled pending terms and redistribution review.')
on conflict (slug) do nothing;

-- Publicly displayable Alternative.me sentiment is materialized separately
-- from the staff-only candidate inbox so the dashboard does not call the provider
-- on every visitor page load.
create table if not exists public.market_sentiment_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  sentiment_index smallint not null check (sentiment_index between 0 and 100),
  classification text not null,
  observed_at timestamptz not null,
  source_url text not null,
  attribution text not null default 'Data from alternative.me',
  raw_payload jsonb,
  collected_at timestamptz not null default now(),
  constraint market_sentiment_provider_observation_unique unique (provider_id, observed_at)
);

create index if not exists market_sentiment_observed_idx
  on public.market_sentiment_snapshots(observed_at desc);

alter table public.market_sentiment_snapshots enable row level security;
drop policy if exists "Public read market sentiment" on public.market_sentiment_snapshots;
create policy "Public read market sentiment"
  on public.market_sentiment_snapshots for select to anon, authenticated
  using (true);

revoke insert, update, delete on public.market_sentiment_snapshots from anon, authenticated;
grant select on public.market_sentiment_snapshots to anon, authenticated;
grant select, insert, update on public.market_sentiment_snapshots to service_role;

commit;

-- Verification: natural-key duplicates must be zero; RLS must remain enabled.
select count(*) as duplicate_run_record_groups
from (
  select provider_id, record_type, external_record_id
  from public.ingestion_records
  where run_id is not null and provider_id is not null and external_record_id is not null
  group by run_id, provider_id, record_type, external_record_id
  having count(*) > 1
) d;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname='public' and c.relname in ('ingestion_records','market_sentiment_snapshots');

select slug, name, access_type, is_active, attribution_required
from public.data_providers
where slug in ('defillama','github','alternative-me','ethereum-chain-registry','binance-public','kraken-public','geckoterminal','blockscout','etherscan',
               'coinpaprika','coinlore','mempool-space','dexscreener')
order by slug;
);

select slug, name, access_type, is_active, attribution_required
from public.data_providers
where slug in ('defillama','github','alternative-me','ethereum-chain-registry','binance-public','kraken-public','geckoterminal','blockscout','etherscan',
               'coinpaprika','coinlore','mempool-space','dexscreener')
order by slug;
);
  end if;
end
$;

do $$
begin
  if exists (
    select 1
    from public.ingestion_records
    where run_id is not null
      and provider_id is not null
      and external_record_id is not null
    group by run_id, provider_id, record_type, external_record_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate ingestion_records natural keys exist; reconcile them before creating the unique index.';
  end if;
end
$$;

create unique index if not exists ingestion_records_run_provider_type_external_uidx
  on public.ingestion_records(run_id, provider_id, record_type, external_record_id);

create index if not exists ingestion_records_status_collected_idx
  on public.ingestion_records(processing_status, collected_at desc);

create index if not exists ingestion_records_type_collected_idx
  on public.ingestion_records(record_type, collected_at desc);

-- Register additional discovery sources. These are source records, not a claim
-- that every endpoint is cleared for commercial redistribution.
insert into public.data_providers
  (name, slug, provider_type, website_url, api_documentation_url,
   access_type, is_active, attribution_required, notes)
values
  ('Ethereum Chain Registry', 'ethereum-chain-registry', 'EVM chain metadata and RPC/explorer directory',
   'https://chainid.network/', 'https://github.com/ethereum-lists/chains',
   'public_static_mit', true, true,
   'Open chain metadata registry under MIT licence. Preserve licence notice. RPC endpoints are stored as unverified references and must not be auto-trusted.'),
  ('Binance Public Market Data', 'binance-public', 'Centralized exchange spot market data',
   'https://www.binance.com/', 'https://developers.binance.com/en/docs/products/spot/rest-api',
   'public_no_key_terms_review', false, true,
   'Public market-data-only API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Kraken Public Market Data', 'kraken-public', 'Centralized exchange spot market data',
   'https://www.kraken.com/', 'https://docs.kraken.com/api/docs/rest-api/get-ticker-information',
   'public_no_key_terms_review', false, true,
   'Public ticker API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Ethereum Foundation Blog', 'ethereum-foundation-blog', 'Official protocol research and ecosystem announcements',
   'https://blog.ethereum.org/', 'https://blog.ethereum.org/en/feed.xml',
   'public_rss_primary_source_terms_review', true, true,
   'Official RSS feed. Candidate announcements only; review source terms, classify each event and verify material claims before publication.'),
  ('Alternative.me', 'alternative-me', 'Crypto market sentiment',
   'https://alternative.me/crypto/fear-and-greed-index/', 'https://alternative.me/crypto/api/',
   'public_no_key_commercial_with_attribution', true, true,
   'Commercial use allowed when source attribution is displayed next to the index. Attribute as Data from alternative.me.'),
  ('GeckoTerminal', 'geckoterminal', 'On-chain DEX pools and token discovery',
   'https://www.geckoterminal.com/', 'https://api.geckoterminal.com/docs/index.html',
   'public_beta_terms_review', false, true,
   'Public API is beta and rate-limited. Disabled until endpoint terms and intended display/redistribution are reviewed.'),
  ('Blockscout', 'blockscout', 'Open blockchain explorer and indexed chain data',
   'https://www.blockscout.com/', 'https://docs.blockscout.com/devs/apis',
   'public_api_per_instance', false, true,
   'API availability, attribution and limits vary by explorer instance and chain. Enable per approved instance.'),
  ('Etherscan', 'etherscan', 'Multichain explorer and contract intelligence',
   'https://etherscan.io/', 'https://docs.etherscan.io/',
   'free_api_key_chain_limited', false, true,
   'Free access is chain- and endpoint-limited; require server-side key and verify current chain eligibility.'),
  ('CoinPaprika', 'coinpaprika', 'Crypto asset metadata and market reference',
   'https://coinpaprika.com/', 'https://docs.coinpaprika.com/',
   'free_personal_use_only', false, true,
   'Free API is personal-use only. Do not use as a commercial customer-facing data source without an appropriate licence.'),
  ('CoinLore', 'coinlore', 'Crypto asset market reference',
   'https://www.coinlore.com/', 'https://www.coinlore.com/cryptocurrency-data-api',
   'public_api_terms_review', false, true,
   'Candidate source only. Verify current terms, coverage, freshness and redistribution rights before enabling.'),
  ('Mempool.space', 'mempool-space', 'Bitcoin mempool and fee intelligence',
   'https://mempool.space/', 'https://mempool.space/docs/api',
   'public_api_terms_review', false, true,
   'Public Bitcoin data API. Review service limits, acceptable use and attribution before production ingestion.'),
  ('DEX Screener', 'dexscreener', 'DEX pair, token profile and liquidity discovery',
   'https://dexscreener.com/', 'https://docs.dexscreener.com/api/reference',
   'public_api_terms_review', false, true,
   'Public endpoints documented with per-endpoint rate limits. Kept disabled pending terms and redistribution review.')
on conflict (slug) do nothing;

-- Publicly displayable Alternative.me sentiment is materialized separately
-- from the staff-only candidate inbox so the dashboard does not call the provider
-- on every visitor page load.
create table if not exists public.market_sentiment_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  sentiment_index smallint not null check (sentiment_index between 0 and 100),
  classification text not null,
  observed_at timestamptz not null,
  source_url text not null,
  attribution text not null default 'Data from alternative.me',
  raw_payload jsonb,
  collected_at timestamptz not null default now(),
  constraint market_sentiment_provider_observation_unique unique (provider_id, observed_at)
);

create index if not exists market_sentiment_observed_idx
  on public.market_sentiment_snapshots(observed_at desc);

alter table public.market_sentiment_snapshots enable row level security;
drop policy if exists "Public read market sentiment" on public.market_sentiment_snapshots;
create policy "Public read market sentiment"
  on public.market_sentiment_snapshots for select to anon, authenticated
  using (true);

revoke insert, update, delete on public.market_sentiment_snapshots from anon, authenticated;
grant select on public.market_sentiment_snapshots to anon, authenticated;
grant select, insert, update on public.market_sentiment_snapshots to service_role;

commit;

-- Verification: natural-key duplicates must be zero; RLS must remain enabled.
select count(*) as duplicate_run_record_groups
from (
  select provider_id, record_type, external_record_id
  from public.ingestion_records
  where run_id is not null and provider_id is not null and external_record_id is not null
  group by run_id, provider_id, record_type, external_record_id
  having count(*) > 1
) d;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname='public' and c.relname in ('ingestion_records','market_sentiment_snapshots');

select slug, name, access_type, is_active, attribution_required
from public.data_providers
where slug in ('defillama','github','alternative-me','ethereum-chain-registry','binance-public','kraken-public','geckoterminal','blockscout','etherscan',
               'coinpaprika','coinlore','mempool-space','dexscreener')
order by slug;

          and length(btrim(coalesce(processing_notes, ''))) > 0
        )
      ) not valid;
  end if;
end
$;

create unique index if not exists ingestion_records_run_provider_type_external_uidx
  on public.ingestion_records(run_id, provider_id, record_type, external_record_id);

create index if not exists ingestion_records_status_collected_idx
  on public.ingestion_records(processing_status, collected_at desc);

create index if not exists ingestion_records_type_collected_idx
  on public.ingestion_records(record_type, collected_at desc);

-- Register additional discovery sources. These are source records, not a claim
-- that every endpoint is cleared for commercial redistribution.
insert into public.data_providers
  (name, slug, provider_type, website_url, api_documentation_url,
   access_type, is_active, attribution_required, notes)
values
  ('Ethereum Chain Registry', 'ethereum-chain-registry', 'EVM chain metadata and RPC/explorer directory',
   'https://chainid.network/', 'https://github.com/ethereum-lists/chains',
   'public_static_mit', true, true,
   'Open chain metadata registry under MIT licence. Preserve licence notice. RPC endpoints are stored as unverified references and must not be auto-trusted.'),
  ('Binance Public Market Data', 'binance-public', 'Centralized exchange spot market data',
   'https://www.binance.com/', 'https://developers.binance.com/en/docs/products/spot/rest-api',
   'public_no_key_terms_review', false, true,
   'Public market-data-only API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Kraken Public Market Data', 'kraken-public', 'Centralized exchange spot market data',
   'https://www.kraken.com/', 'https://docs.kraken.com/api/docs/rest-api/get-ticker-information',
   'public_no_key_terms_review', false, true,
   'Public ticker API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Ethereum Foundation Blog', 'ethereum-foundation-blog', 'Official protocol research and ecosystem announcements',
   'https://blog.ethereum.org/', 'https://blog.ethereum.org/en/feed.xml',
   'public_rss_primary_source_terms_review', true, true,
   'Official RSS feed. Candidate announcements only; review source terms, classify each event and verify material claims before publication.'),
  ('Alternative.me', 'alternative-me', 'Crypto market sentiment',
   'https://alternative.me/crypto/fear-and-greed-index/', 'https://alternative.me/crypto/api/',
   'public_no_key_commercial_with_attribution', true, true,
   'Commercial use allowed when source attribution is displayed next to the index. Attribute as Data from alternative.me.'),
  ('GeckoTerminal', 'geckoterminal', 'On-chain DEX pools and token discovery',
   'https://www.geckoterminal.com/', 'https://api.geckoterminal.com/docs/index.html',
   'public_beta_terms_review', false, true,
   'Public API is beta and rate-limited. Disabled until endpoint terms and intended display/redistribution are reviewed.'),
  ('Blockscout', 'blockscout', 'Open blockchain explorer and indexed chain data',
   'https://www.blockscout.com/', 'https://docs.blockscout.com/devs/apis',
   'public_api_per_instance', false, true,
   'API availability, attribution and limits vary by explorer instance and chain. Enable per approved instance.'),
  ('Etherscan', 'etherscan', 'Multichain explorer and contract intelligence',
   'https://etherscan.io/', 'https://docs.etherscan.io/',
   'free_api_key_chain_limited', false, true,
   'Free access is chain- and endpoint-limited; require server-side key and verify current chain eligibility.'),
  ('CoinPaprika', 'coinpaprika', 'Crypto asset metadata and market reference',
   'https://coinpaprika.com/', 'https://docs.coinpaprika.com/',
   'free_personal_use_only', false, true,
   'Free API is personal-use only. Do not use as a commercial customer-facing data source without an appropriate licence.'),
  ('CoinLore', 'coinlore', 'Crypto asset market reference',
   'https://www.coinlore.com/', 'https://www.coinlore.com/cryptocurrency-data-api',
   'public_api_terms_review', false, true,
   'Candidate source only. Verify current terms, coverage, freshness and redistribution rights before enabling.'),
  ('Mempool.space', 'mempool-space', 'Bitcoin mempool and fee intelligence',
   'https://mempool.space/', 'https://mempool.space/docs/api',
   'public_api_terms_review', false, true,
   'Public Bitcoin data API. Review service limits, acceptable use and attribution before production ingestion.'),
  ('DEX Screener', 'dexscreener', 'DEX pair, token profile and liquidity discovery',
   'https://dexscreener.com/', 'https://docs.dexscreener.com/api/reference',
   'public_api_terms_review', false, true,
   'Public endpoints documented with per-endpoint rate limits. Kept disabled pending terms and redistribution review.')
on conflict (slug) do nothing;

-- Publicly displayable Alternative.me sentiment is materialized separately
-- from the staff-only candidate inbox so the dashboard does not call the provider
-- on every visitor page load.
create table if not exists public.market_sentiment_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  sentiment_index smallint not null check (sentiment_index between 0 and 100),
  classification text not null,
  observed_at timestamptz not null,
  source_url text not null,
  attribution text not null default 'Data from alternative.me',
  raw_payload jsonb,
  collected_at timestamptz not null default now(),
  constraint market_sentiment_provider_observation_unique unique (provider_id, observed_at)
);

create index if not exists market_sentiment_observed_idx
  on public.market_sentiment_snapshots(observed_at desc);

alter table public.market_sentiment_snapshots enable row level security;
drop policy if exists "Public read market sentiment" on public.market_sentiment_snapshots;
create policy "Public read market sentiment"
  on public.market_sentiment_snapshots for select to anon, authenticated
  using (true);

revoke insert, update, delete on public.market_sentiment_snapshots from anon, authenticated;
grant select on public.market_sentiment_snapshots to anon, authenticated;
grant select, insert, update on public.market_sentiment_snapshots to service_role;

commit;

-- Verification: natural-key duplicates must be zero; RLS must remain enabled.
select count(*) as duplicate_run_record_groups
from (
  select provider_id, record_type, external_record_id
  from public.ingestion_records
  where run_id is not null and provider_id is not null and external_record_id is not null
  group by run_id, provider_id, record_type, external_record_id
  having count(*) > 1
) d;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname='public' and c.relname in ('ingestion_records','market_sentiment_snapshots');

select count(*) as accepted_without_primary_evidence
from public.ingestion_records
where processing_status = 'accepted'
  and (verification_evidence_url is null or verification_evidence_url !~ '^https://[^[:space:]]+

select slug, name, access_type, is_active, attribution_required
from public.data_providers
where slug in ('defillama','github','alternative-me','ethereum-chain-registry','binance-public','kraken-public','geckoterminal','blockscout','etherscan',
               'coinpaprika','coinlore','mempool-space','dexscreener')
order by slug;
);
  end if;
end
$;

do $$
begin
  if exists (
    select 1
    from public.ingestion_records
    where run_id is not null
      and provider_id is not null
      and external_record_id is not null
    group by run_id, provider_id, record_type, external_record_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate ingestion_records natural keys exist; reconcile them before creating the unique index.';
  end if;
end
$$;

create unique index if not exists ingestion_records_run_provider_type_external_uidx
  on public.ingestion_records(run_id, provider_id, record_type, external_record_id);

create index if not exists ingestion_records_status_collected_idx
  on public.ingestion_records(processing_status, collected_at desc);

create index if not exists ingestion_records_type_collected_idx
  on public.ingestion_records(record_type, collected_at desc);

-- Register additional discovery sources. These are source records, not a claim
-- that every endpoint is cleared for commercial redistribution.
insert into public.data_providers
  (name, slug, provider_type, website_url, api_documentation_url,
   access_type, is_active, attribution_required, notes)
values
  ('Ethereum Chain Registry', 'ethereum-chain-registry', 'EVM chain metadata and RPC/explorer directory',
   'https://chainid.network/', 'https://github.com/ethereum-lists/chains',
   'public_static_mit', true, true,
   'Open chain metadata registry under MIT licence. Preserve licence notice. RPC endpoints are stored as unverified references and must not be auto-trusted.'),
  ('Binance Public Market Data', 'binance-public', 'Centralized exchange spot market data',
   'https://www.binance.com/', 'https://developers.binance.com/en/docs/products/spot/rest-api',
   'public_no_key_terms_review', false, true,
   'Public market-data-only API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Kraken Public Market Data', 'kraken-public', 'Centralized exchange spot market data',
   'https://www.kraken.com/', 'https://docs.kraken.com/api/docs/rest-api/get-ticker-information',
   'public_no_key_terms_review', false, true,
   'Public ticker API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Ethereum Foundation Blog', 'ethereum-foundation-blog', 'Official protocol research and ecosystem announcements',
   'https://blog.ethereum.org/', 'https://blog.ethereum.org/en/feed.xml',
   'public_rss_primary_source_terms_review', true, true,
   'Official RSS feed. Candidate announcements only; review source terms, classify each event and verify material claims before publication.'),
  ('Alternative.me', 'alternative-me', 'Crypto market sentiment',
   'https://alternative.me/crypto/fear-and-greed-index/', 'https://alternative.me/crypto/api/',
   'public_no_key_commercial_with_attribution', true, true,
   'Commercial use allowed when source attribution is displayed next to the index. Attribute as Data from alternative.me.'),
  ('GeckoTerminal', 'geckoterminal', 'On-chain DEX pools and token discovery',
   'https://www.geckoterminal.com/', 'https://api.geckoterminal.com/docs/index.html',
   'public_beta_terms_review', false, true,
   'Public API is beta and rate-limited. Disabled until endpoint terms and intended display/redistribution are reviewed.'),
  ('Blockscout', 'blockscout', 'Open blockchain explorer and indexed chain data',
   'https://www.blockscout.com/', 'https://docs.blockscout.com/devs/apis',
   'public_api_per_instance', false, true,
   'API availability, attribution and limits vary by explorer instance and chain. Enable per approved instance.'),
  ('Etherscan', 'etherscan', 'Multichain explorer and contract intelligence',
   'https://etherscan.io/', 'https://docs.etherscan.io/',
   'free_api_key_chain_limited', false, true,
   'Free access is chain- and endpoint-limited; require server-side key and verify current chain eligibility.'),
  ('CoinPaprika', 'coinpaprika', 'Crypto asset metadata and market reference',
   'https://coinpaprika.com/', 'https://docs.coinpaprika.com/',
   'free_personal_use_only', false, true,
   'Free API is personal-use only. Do not use as a commercial customer-facing data source without an appropriate licence.'),
  ('CoinLore', 'coinlore', 'Crypto asset market reference',
   'https://www.coinlore.com/', 'https://www.coinlore.com/cryptocurrency-data-api',
   'public_api_terms_review', false, true,
   'Candidate source only. Verify current terms, coverage, freshness and redistribution rights before enabling.'),
  ('Mempool.space', 'mempool-space', 'Bitcoin mempool and fee intelligence',
   'https://mempool.space/', 'https://mempool.space/docs/api',
   'public_api_terms_review', false, true,
   'Public Bitcoin data API. Review service limits, acceptable use and attribution before production ingestion.'),
  ('DEX Screener', 'dexscreener', 'DEX pair, token profile and liquidity discovery',
   'https://dexscreener.com/', 'https://docs.dexscreener.com/api/reference',
   'public_api_terms_review', false, true,
   'Public endpoints documented with per-endpoint rate limits. Kept disabled pending terms and redistribution review.')
on conflict (slug) do nothing;

-- Publicly displayable Alternative.me sentiment is materialized separately
-- from the staff-only candidate inbox so the dashboard does not call the provider
-- on every visitor page load.
create table if not exists public.market_sentiment_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  sentiment_index smallint not null check (sentiment_index between 0 and 100),
  classification text not null,
  observed_at timestamptz not null,
  source_url text not null,
  attribution text not null default 'Data from alternative.me',
  raw_payload jsonb,
  collected_at timestamptz not null default now(),
  constraint market_sentiment_provider_observation_unique unique (provider_id, observed_at)
);

create index if not exists market_sentiment_observed_idx
  on public.market_sentiment_snapshots(observed_at desc);

alter table public.market_sentiment_snapshots enable row level security;
drop policy if exists "Public read market sentiment" on public.market_sentiment_snapshots;
create policy "Public read market sentiment"
  on public.market_sentiment_snapshots for select to anon, authenticated
  using (true);

revoke insert, update, delete on public.market_sentiment_snapshots from anon, authenticated;
grant select on public.market_sentiment_snapshots to anon, authenticated;
grant select, insert, update on public.market_sentiment_snapshots to service_role;

commit;

-- Verification: natural-key duplicates must be zero; RLS must remain enabled.
select count(*) as duplicate_run_record_groups
from (
  select provider_id, record_type, external_record_id
  from public.ingestion_records
  where run_id is not null and provider_id is not null and external_record_id is not null
  group by run_id, provider_id, record_type, external_record_id
  having count(*) > 1
) d;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname='public' and c.relname in ('ingestion_records','market_sentiment_snapshots');

select slug, name, access_type, is_active, attribution_required
from public.data_providers
where slug in ('defillama','github','alternative-me','ethereum-chain-registry','binance-public','kraken-public','geckoterminal','blockscout','etherscan',
               'coinpaprika','coinlore','mempool-space','dexscreener')
order by slug;
);

select slug, name, access_type, is_active, attribution_required
from public.data_providers
where slug in ('defillama','github','alternative-me','ethereum-chain-registry','binance-public','kraken-public','geckoterminal','blockscout','etherscan',
               'coinpaprika','coinlore','mempool-space','dexscreener')
order by slug;
);
  end if;
end
$;

do $$
begin
  if exists (
    select 1
    from public.ingestion_records
    where run_id is not null
      and provider_id is not null
      and external_record_id is not null
    group by run_id, provider_id, record_type, external_record_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate ingestion_records natural keys exist; reconcile them before creating the unique index.';
  end if;
end
$$;

create unique index if not exists ingestion_records_run_provider_type_external_uidx
  on public.ingestion_records(run_id, provider_id, record_type, external_record_id);

create index if not exists ingestion_records_status_collected_idx
  on public.ingestion_records(processing_status, collected_at desc);

create index if not exists ingestion_records_type_collected_idx
  on public.ingestion_records(record_type, collected_at desc);

-- Register additional discovery sources. These are source records, not a claim
-- that every endpoint is cleared for commercial redistribution.
insert into public.data_providers
  (name, slug, provider_type, website_url, api_documentation_url,
   access_type, is_active, attribution_required, notes)
values
  ('Ethereum Chain Registry', 'ethereum-chain-registry', 'EVM chain metadata and RPC/explorer directory',
   'https://chainid.network/', 'https://github.com/ethereum-lists/chains',
   'public_static_mit', true, true,
   'Open chain metadata registry under MIT licence. Preserve licence notice. RPC endpoints are stored as unverified references and must not be auto-trusted.'),
  ('Binance Public Market Data', 'binance-public', 'Centralized exchange spot market data',
   'https://www.binance.com/', 'https://developers.binance.com/en/docs/products/spot/rest-api',
   'public_no_key_terms_review', false, true,
   'Public market-data-only API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Kraken Public Market Data', 'kraken-public', 'Centralized exchange spot market data',
   'https://www.kraken.com/', 'https://docs.kraken.com/api/docs/rest-api/get-ticker-information',
   'public_no_key_terms_review', false, true,
   'Public ticker API. Keep disabled until applicable market-data terms and customer display rights are reviewed.'),
  ('Ethereum Foundation Blog', 'ethereum-foundation-blog', 'Official protocol research and ecosystem announcements',
   'https://blog.ethereum.org/', 'https://blog.ethereum.org/en/feed.xml',
   'public_rss_primary_source_terms_review', true, true,
   'Official RSS feed. Candidate announcements only; review source terms, classify each event and verify material claims before publication.'),
  ('Alternative.me', 'alternative-me', 'Crypto market sentiment',
   'https://alternative.me/crypto/fear-and-greed-index/', 'https://alternative.me/crypto/api/',
   'public_no_key_commercial_with_attribution', true, true,
   'Commercial use allowed when source attribution is displayed next to the index. Attribute as Data from alternative.me.'),
  ('GeckoTerminal', 'geckoterminal', 'On-chain DEX pools and token discovery',
   'https://www.geckoterminal.com/', 'https://api.geckoterminal.com/docs/index.html',
   'public_beta_terms_review', false, true,
   'Public API is beta and rate-limited. Disabled until endpoint terms and intended display/redistribution are reviewed.'),
  ('Blockscout', 'blockscout', 'Open blockchain explorer and indexed chain data',
   'https://www.blockscout.com/', 'https://docs.blockscout.com/devs/apis',
   'public_api_per_instance', false, true,
   'API availability, attribution and limits vary by explorer instance and chain. Enable per approved instance.'),
  ('Etherscan', 'etherscan', 'Multichain explorer and contract intelligence',
   'https://etherscan.io/', 'https://docs.etherscan.io/',
   'free_api_key_chain_limited', false, true,
   'Free access is chain- and endpoint-limited; require server-side key and verify current chain eligibility.'),
  ('CoinPaprika', 'coinpaprika', 'Crypto asset metadata and market reference',
   'https://coinpaprika.com/', 'https://docs.coinpaprika.com/',
   'free_personal_use_only', false, true,
   'Free API is personal-use only. Do not use as a commercial customer-facing data source without an appropriate licence.'),
  ('CoinLore', 'coinlore', 'Crypto asset market reference',
   'https://www.coinlore.com/', 'https://www.coinlore.com/cryptocurrency-data-api',
   'public_api_terms_review', false, true,
   'Candidate source only. Verify current terms, coverage, freshness and redistribution rights before enabling.'),
  ('Mempool.space', 'mempool-space', 'Bitcoin mempool and fee intelligence',
   'https://mempool.space/', 'https://mempool.space/docs/api',
   'public_api_terms_review', false, true,
   'Public Bitcoin data API. Review service limits, acceptable use and attribution before production ingestion.'),
  ('DEX Screener', 'dexscreener', 'DEX pair, token profile and liquidity discovery',
   'https://dexscreener.com/', 'https://docs.dexscreener.com/api/reference',
   'public_api_terms_review', false, true,
   'Public endpoints documented with per-endpoint rate limits. Kept disabled pending terms and redistribution review.')
on conflict (slug) do nothing;

-- Publicly displayable Alternative.me sentiment is materialized separately
-- from the staff-only candidate inbox so the dashboard does not call the provider
-- on every visitor page load.
create table if not exists public.market_sentiment_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.data_providers(id) on delete restrict,
  sentiment_index smallint not null check (sentiment_index between 0 and 100),
  classification text not null,
  observed_at timestamptz not null,
  source_url text not null,
  attribution text not null default 'Data from alternative.me',
  raw_payload jsonb,
  collected_at timestamptz not null default now(),
  constraint market_sentiment_provider_observation_unique unique (provider_id, observed_at)
);

create index if not exists market_sentiment_observed_idx
  on public.market_sentiment_snapshots(observed_at desc);

alter table public.market_sentiment_snapshots enable row level security;
drop policy if exists "Public read market sentiment" on public.market_sentiment_snapshots;
create policy "Public read market sentiment"
  on public.market_sentiment_snapshots for select to anon, authenticated
  using (true);

revoke insert, update, delete on public.market_sentiment_snapshots from anon, authenticated;
grant select on public.market_sentiment_snapshots to anon, authenticated;
grant select, insert, update on public.market_sentiment_snapshots to service_role;

commit;

-- Verification: natural-key duplicates must be zero; RLS must remain enabled.
select count(*) as duplicate_run_record_groups
from (
  select provider_id, record_type, external_record_id
  from public.ingestion_records
  where run_id is not null and provider_id is not null and external_record_id is not null
  group by run_id, provider_id, record_type, external_record_id
  having count(*) > 1
) d;

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname='public' and c.relname in ('ingestion_records','market_sentiment_snapshots');

select slug, name, access_type, is_active, attribution_required
from public.data_providers
where slug in ('defillama','github','alternative-me','ethereum-chain-registry','binance-public','kraken-public','geckoterminal','blockscout','etherscan',
               'coinpaprika','coinlore','mempool-space','dexscreener')
order by slug;
