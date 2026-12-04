-- Expand official software release monitoring to additional protocol/client teams.
insert into public.official_project_feed_registry
(feed_name,publisher,feed_url,feed_format,content_category,ecosystem,attribution_required,usage_status)
values
('Uniswap v4 Core Releases','Uniswap','https://github.com/Uniswap/v4-core/releases.atom','atom','software_release','Ethereum DeFi',true,'internal_review_only'),
('Arbitrum Nitro Releases','Offchain Labs','https://github.com/OffchainLabs/nitro/releases.atom','atom','software_release','Arbitrum',true,'internal_review_only'),
('Aave Protocol Releases','Aave','https://github.com/aave/aave-v3-origin/releases.atom','atom','software_release','Aave',true,'internal_review_only'),
('AvalancheGo Releases','Ava Labs','https://github.com/ava-labs/avalanchego/releases.atom','atom','software_release','Avalanche',true,'internal_review_only'),
('Cosmos SDK Releases','Cosmos','https://github.com/cosmos/cosmos-sdk/releases.atom','atom','software_release','Cosmos',true,'internal_review_only'),
('Polygon Bor Releases','Polygon','https://github.com/0xPolygon/bor/releases.atom','atom','software_release','Polygon',true,'internal_review_only'),
('Reth Releases','Paradigm','https://github.com/paradigmxyz/reth/releases.atom','atom','software_release','Ethereum',true,'internal_review_only'),
('Cairo Language Releases','StarkWare','https://github.com/starkware-libs/cairo-lang/releases.atom','atom','software_release','Starknet',true,'internal_review_only'),
('Wormhole Releases','Wormhole Foundation','https://github.com/wormhole-foundation/wormhole/releases.atom','atom','software_release','Wormhole',true,'internal_review_only')
on conflict(feed_url) do update set
 feed_name=excluded.feed_name,publisher=excluded.publisher,feed_format=excluded.feed_format,
 content_category=excluded.content_category,ecosystem=excluded.ecosystem,
 attribution_required=excluded.attribution_required,usage_status=excluded.usage_status,
 is_active=true,updated_at=now();

update public.data_providers
set notes='Curated 12 official RSS/Atom feeds spanning Ethereum, Solana, Arbitrum, Aave, Avalanche, Cosmos, Polygon, Starknet, Uniswap and Wormhole. Poll every 30 minutes; store title, canonical source link, publication time and short internal review summary. No automatic project matching, evidence verification or public display. Attribution and redistribution terms are reviewed per source before any public use.',
updated_at=now()
where slug='official_project_feeds';
