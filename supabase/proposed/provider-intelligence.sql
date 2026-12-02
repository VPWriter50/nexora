-- NEXORA provider intelligence: evidence-backed directory and review history
-- REVIEW ONLY. Requires supabase/proposed/research-access.sql first.
-- Do not apply to production until the complete migration set is reviewed and rehearsed.
-- The existing curated catalogue is seeded only as private, unverified drafts.

begin;

create table if not exists public.provider_directory (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+([a-z0-9-]*[a-z0-9])?$'),
  name text not null check (length(trim(name)) between 1 and 160),
  category text not null check (category in (
    'Exchange','DEX','Wallet','Analytics','Explorer','Security','Infrastructure',
    'Bridge','Converter','Portfolio','Staking','Developer','Tax','NFT','Governance','Research'
  )),
  official_url text not null check (official_url ~ '^https://[^[:space:]]+$'),
  summary text not null default '',
  custody_model text not null default 'unknown'
    check (custody_model in ('custodial','non_custodial','hybrid','protocol_interface','unknown')),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','in_review','verified','disputed','stale')),
  verification_scope_country char(2)
    check (verification_scope_country is null or verification_scope_country ~ '^[A-Z]{2}$'),
  regional_availability text not null default 'not_assessed'
    check (regional_availability in ('not_assessed','available','restricted','unavailable','varies')),
  last_reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_published_must_be_verified check (not published or verification_status = 'verified'),
  constraint provider_verified_scope_required check (
    verification_status <> 'verified' or
    (verification_scope_country is not null and last_reviewed_at is not null and reviewed_by is not null)
  )
);
-- Seed the existing curated catalogue as private, unverified review drafts.
-- No seeded provider is published, endorsed, or independently verified.
insert into public.provider_directory
  (slug, name, category, official_url, summary, custody_model)
values
  ('binance', 'Binance', 'Exchange', 'https://www.binance.com/', 'Centralized trading venue with spot and other crypto services; product access varies by region.', 'custodial'),
  ('coinbase', 'Coinbase', 'Exchange', 'https://www.coinbase.com/', 'Crypto exchange and custody ecosystem with consumer and institutional products.', 'custodial'),
  ('kraken', 'Kraken', 'Exchange', 'https://www.kraken.com/', 'Crypto exchange offering spot markets and additional trading products in supported locations.', 'custodial'),
  ('okx', 'OKX', 'Exchange', 'https://www.okx.com/', 'Exchange and Web3 ecosystem spanning trading and wallet products.', 'custodial'),
  ('bybit', 'Bybit', 'Exchange', 'https://www.bybit.com/', 'Crypto trading platform with product access subject to local rules and eligibility.', 'custodial'),
  ('uniswap', 'Uniswap', 'DEX', 'https://app.uniswap.org/', 'On-chain token swap protocol and interface across supported networks.', 'non_custodial'),
  ('jupiter', 'Jupiter', 'DEX', 'https://jup.ag/', 'Solana ecosystem swap aggregation and DeFi routing tools.', 'non_custodial'),
  ('metamask', 'MetaMask', 'Wallet', 'https://metamask.io/', 'Self-custody wallet for interacting with Ethereum and supported EVM networks.', 'non_custodial'),
  ('rabby-wallet', 'Rabby Wallet', 'Wallet', 'https://rabby.io/', 'EVM-focused self-custody wallet with transaction simulation and network context features.', 'non_custodial'),
  ('trust-wallet', 'Trust Wallet', 'Wallet', 'https://trustwallet.com/', 'Multichain self-custody wallet for managing supported crypto assets.', 'non_custodial'),
  ('phantom', 'Phantom', 'Wallet', 'https://phantom.com/', 'Self-custody wallet for Solana and other supported blockchain ecosystems.', 'non_custodial'),
  ('ledger', 'Ledger', 'Wallet', 'https://www.ledger.com/', 'Hardware wallet products designed to keep private keys isolated from internet-connected devices.', 'non_custodial'),
  ('trezor', 'Trezor', 'Wallet', 'https://trezor.io/', 'Hardware wallet ecosystem for offline key management and transaction signing.', 'non_custodial'),
  ('coingecko', 'CoinGecko', 'Analytics', 'https://www.coingecko.com/', 'Crypto asset discovery, market data, categories and historical market information.', 'unknown'),
  ('defillama', 'DefiLlama', 'Analytics', 'https://defillama.com/', 'Open DeFi dashboards covering protocol TVL, chains, stablecoins and related metrics.', 'unknown'),
  ('dune', 'Dune', 'Analytics', 'https://dune.com/', 'Community-built blockchain analytics and SQL-powered dashboards.', 'unknown'),
  ('debank', 'DeBank', 'Analytics', 'https://debank.com/', 'On-chain portfolio and DeFi position discovery across supported networks.', 'unknown'),
  ('etherscan', 'Etherscan', 'Explorer', 'https://etherscan.io/', 'Ethereum explorer for transactions, addresses, contracts, tokens and network activity.', 'unknown'),
  ('solscan', 'Solscan', 'Explorer', 'https://solscan.io/', 'Solana explorer for accounts, transactions, tokens and program activity.', 'unknown'),
  ('blockscout', 'Blockscout', 'Explorer', 'https://www.blockscout.com/', 'Open-source explorer infrastructure used by multiple EVM networks.', 'unknown'),
  ('revoke-cash', 'Revoke.cash', 'Security', 'https://revoke.cash/', 'Review and revoke token approvals and permissions on supported networks.', 'unknown'),
  ('de-fi-scanner', 'De.Fi Scanner', 'Security', 'https://de.fi/', 'Token and contract risk scanning tools; automated results need independent review.', 'unknown'),
  ('chainlist', 'Chainlist', 'Infrastructure', 'https://chainlist.org/', 'Community-maintained directory for adding EVM networks to compatible wallets.', 'unknown'),
  ('l2beat', 'L2BEAT', 'Analytics', 'https://l2beat.com/', 'Research and monitoring of Ethereum scaling systems and their risk assumptions.', 'unknown'),
  ('wormhole', 'Wormhole', 'Bridge', 'https://wormhole.com/', 'Cross-chain messaging and token transfer infrastructure across supported ecosystems.', 'protocol_interface'),
  ('across', 'Across', 'Bridge', 'https://across.to/', 'Cross-chain bridge protocol with routes and liquidity across supported networks.', 'protocol_interface'),
  ('changenow', 'ChangeNOW', 'Converter', 'https://changenow.io/', 'Third-party crypto swap service; exchange rates, limits and custody terms vary.', 'unknown'),
  ('cryptocompare', 'CryptoCompare', 'Converter', 'https://www.cryptocompare.com/', 'Crypto market data resources and conversion tools.', 'unknown'),
  ('zerion', 'Zerion', 'Portfolio', 'https://zerion.io/', 'Track wallets, tokens and DeFi positions across supported blockchain networks.', 'unknown'),
  ('zapper', 'Zapper', 'Portfolio', 'https://zapper.xyz/', 'Explore wallet activity, token balances and DeFi positions across supported chains.', 'unknown'),
  ('lido', 'Lido', 'Staking', 'https://lido.fi/', 'Liquid staking protocol for supported proof-of-stake assets; understand smart-contract and depeg risks.', 'protocol_interface'),
  ('rocket-pool', 'Rocket Pool', 'Staking', 'https://rocketpool.net/', 'Ethereum staking protocol with node-operator and liquid-staking participation paths.', 'protocol_interface'),
  ('tenderly', 'Tenderly', 'Developer', 'https://tenderly.co/', 'Debug, simulate and monitor smart-contract transactions and development workflows.', 'unknown'),
  ('alchemy', 'Alchemy', 'Developer', 'https://www.alchemy.com/', 'Blockchain APIs and developer infrastructure with plan limits and network coverage to verify.', 'unknown'),
  ('quicknode', 'QuickNode', 'Developer', 'https://www.quicknode.com/', 'Node and RPC infrastructure for building applications on supported blockchain networks.', 'unknown'),
  ('koinly', 'Koinly', 'Tax', 'https://koinly.io/', 'Crypto tax reporting and transaction aggregation; jurisdiction coverage and tax treatment vary.', 'unknown'),
  ('cointracker', 'CoinTracker', 'Tax', 'https://www.cointracker.io/', 'Crypto portfolio and tax reporting tools with supported integrations by region.', 'unknown'),
  ('opensea', 'OpenSea', 'NFT', 'https://opensea.io/', 'Marketplace for discovering and trading supported digital collectibles and NFTs.', 'unknown'),
  ('magic-eden', 'Magic Eden', 'NFT', 'https://magiceden.io/', 'Marketplace ecosystem for NFTs and digital assets across supported chains.', 'unknown'),
  ('snapshot', 'Snapshot', 'Governance', 'https://snapshot.org/', 'Explore community proposals and token-holder governance voting for supported organizations.', 'unknown'),
  ('tally', 'Tally', 'Governance', 'https://www.tally.xyz/', 'Explore governance proposals, delegates and on-chain voting for supported protocols.', 'unknown'),
  ('messari', 'Messari', 'Research', 'https://messari.io/', 'Digital-asset research, project profiles and market intelligence; some features require a subscription.', 'unknown'),
  ('coinmarketcap', 'CoinMarketCap', 'Analytics', 'https://coinmarketcap.com/', 'Market listings, asset profiles, rankings and crypto market reference data.', 'unknown'),
  ('cryptoquant', 'CryptoQuant', 'Analytics', 'https://cryptoquant.com/', 'On-chain and exchange-flow analytics with feature availability depending on plan.', 'unknown')
on conflict (slug) do nothing;

create table if not exists public.provider_evidence (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_directory(id) on delete cascade,
  evidence_type text not null check (evidence_type in (
    'official_homepage','fees','supported_networks','regional_availability',
    'custody_model','security_documentation','terms','other'
  )),
  evidence_outcome text not null default 'context_only'
    check (evidence_outcome in ('supports','contradicts','context_only')),
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  source_url text not null check (source_url ~ '^https://[^[:space:]]+$'),
  source_title text not null check (length(trim(source_title)) between 1 and 240),
  source_published_at timestamptz,
  checked_at timestamptz not null default now(),
  checked_by uuid not null references auth.users(id) on delete restrict,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists provider_evidence_provider_scope_idx
  on public.provider_evidence(provider_id, country_code, evidence_type, checked_at desc);
-- Evidence timestamps are server-assigned at insertion, not client supplied.
create or replace function nexora_private.stamp_provider_evidence()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  if auth.uid() is not null and new.checked_by is distinct from auth.uid() then
    raise exception 'Evidence checker must match the authenticated user';
  end if;
  new.checked_at = now();
  return new;
end;
$function$;
revoke all on function nexora_private.stamp_provider_evidence() from public, anon, authenticated;
drop trigger if exists provider_evidence_server_timestamp on public.provider_evidence;
create trigger provider_evidence_server_timestamp
before insert on public.provider_evidence
for each row execute function nexora_private.stamp_provider_evidence();

create index if not exists provider_directory_public_category_idx
  on public.provider_directory(category, name) where published = true;

create table if not exists public.provider_review_events (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_directory(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null check (event_type in (
    'created','evidence_added','status_changed','scope_changed','published','unpublished','review_note'
  )),
  previous_status text,
  new_status text,
  country_code char(2) check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists provider_review_events_provider_created_idx
  on public.provider_review_events(provider_id, created_at desc);

-- "Verified" means a narrowly scoped country review with current primary evidence
-- for homepage, fees, supported networks, custody model and regional availability.
-- It is not a security audit, licensing opinion or global availability guarantee.
create or replace function nexora_private.provider_verification_evidence_complete(
  target_provider uuid, target_country char(2)
) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $function$
  select count(distinct evidence_type) = 5
  from public.provider_evidence
  where provider_id = target_provider
    and country_code = target_country
    and evidence_outcome = 'supports'
    and checked_at >= now() - interval '90 days'
    and checked_at <= now() + interval '5 minutes'
    and evidence_type in (
      'official_homepage','fees','supported_networks',
      'regional_availability','custody_model'
    );
$function$;

revoke all on function nexora_private.provider_verification_evidence_complete(uuid, char) from public, anon, authenticated;
grant execute on function nexora_private.provider_verification_evidence_complete(uuid, char) to authenticated;

create or replace function nexora_private.guard_provider_verified_status()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, nexora_private
as $function$
begin
  if new.verification_status = 'verified' then
    if new.verification_scope_country is null or new.last_reviewed_at is null or new.reviewed_by is null then
      raise exception 'Verified provider records require a country scope, review timestamp and reviewer';
    end if;
    if new.last_reviewed_at < now() - interval '90 days'
       or new.last_reviewed_at > now() + interval '5 minutes' then
      raise exception 'Verified provider review timestamp must be within the last 90 days and cannot be future-dated';
    end if;
    if auth.uid() is not null and new.reviewed_by is distinct from auth.uid() then
      raise exception 'Verified provider reviewer must match the authenticated reviewer';
    end if;
    if not nexora_private.provider_verification_evidence_complete(new.id, new.verification_scope_country) then
      raise exception 'Verified status requires five current supporting evidence categories for the selected country';
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$function$;

revoke all on function nexora_private.guard_provider_verified_status() from public, anon, authenticated;
drop trigger if exists provider_directory_verified_guard on public.provider_directory;
create trigger provider_directory_verified_guard
before insert or update on public.provider_directory
for each row execute function nexora_private.guard_provider_verified_status();

alter table public.provider_directory enable row level security;
alter table public.provider_evidence enable row level security;
alter table public.provider_review_events enable row level security;

drop policy if exists "Public read published provider directory" on public.provider_directory;
create policy "Public read published provider directory"
  on public.provider_directory for select to anon, authenticated
  using (
    published = true
    and verification_status = 'verified'
    and last_reviewed_at >= now() - interval '90 days'
    and last_reviewed_at <= now() + interval '5 minutes'
  );
drop policy if exists "NEXORA staff read provider directory" on public.provider_directory;
create policy "NEXORA staff read provider directory"
  on public.provider_directory for select to authenticated
  using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "NEXORA analysts manage provider directory" on public.provider_directory;
create policy "NEXORA analysts manage provider directory"
  on public.provider_directory for all to authenticated
  using (nexora_private.has_any_role(array['admin','analyst']))
  with check (nexora_private.has_any_role(array['admin','analyst']));

drop policy if exists "NEXORA staff read provider evidence" on public.provider_evidence;
create policy "NEXORA staff read provider evidence"
  on public.provider_evidence for select to authenticated
  using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "NEXORA analysts add provider evidence" on public.provider_evidence;
create policy "NEXORA analysts add provider evidence"
  on public.provider_evidence for insert to authenticated
  with check (
    checked_by = (select auth.uid())
    and nexora_private.has_any_role(array['admin','analyst'])
  );

drop policy if exists "NEXORA staff read provider review events" on public.provider_review_events;
create policy "NEXORA staff read provider review events"
  on public.provider_review_events for select to authenticated
  using (nexora_private.has_any_role(array['admin','analyst','reviewer']));
drop policy if exists "NEXORA analysts append provider review events" on public.provider_review_events;
create policy "NEXORA analysts append provider review events"
  on public.provider_review_events for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and nexora_private.has_any_role(array['admin','analyst'])
  );

revoke all on public.provider_directory, public.provider_evidence, public.provider_review_events from anon, authenticated;
grant select on public.provider_directory to anon, authenticated;
grant insert, update on public.provider_directory to authenticated;
grant select, insert on public.provider_evidence to authenticated;
grant select, insert on public.provider_review_events to authenticated;

-- Verification: all three tables must have RLS enabled; public can only read
-- published directory rows; evidence and review history remain staff-only.
select c.relname as table_name, c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'select') as anon_can_select,
  has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select,
  has_table_privilege('authenticated', c.oid, 'insert') as authenticated_can_insert
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('provider_directory','provider_evidence','provider_review_events')
order by c.relname;

commit;
