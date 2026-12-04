-- Expand official project release monitoring to 23 curated RSS/Atom feeds.
insert into public.official_project_feed_registry
(feed_name,publisher,feed_url,feed_format,content_category,ecosystem,attribution_required,usage_status)
values
('Optimism Releases','OP Labs','https://github.com/ethereum-optimism/optimism/releases.atom','atom','software_release','Optimism',true,'internal_review_only'),
('Chainlink Releases','Chainlink','https://github.com/smartcontractkit/chainlink/releases.atom','atom','software_release','Chainlink',true,'internal_review_only'),
('Celestia Releases','Celestia','https://github.com/celestiaorg/celestia-app/releases.atom','atom','software_release','Celestia',true,'internal_review_only'),
('Sui Releases','Mysten Labs','https://github.com/MystenLabs/sui/releases.atom','atom','software_release','Sui',true,'internal_review_only'),
('Aptos Releases','Aptos Labs','https://github.com/aptos-labs/aptos-core/releases.atom','atom','software_release','Aptos',true,'internal_review_only'),
('NEAR Protocol Releases','NEAR','https://github.com/near/nearcore/releases.atom','atom','software_release','NEAR',true,'internal_review_only'),
('Polkadot SDK Releases','Parity Technologies','https://github.com/paritytech/polkadot-sdk/releases.atom','atom','software_release','Polkadot',true,'internal_review_only'),
('ZKsync Era Releases','Matter Labs','https://github.com/matter-labs/zksync-era/releases.atom','atom','software_release','ZKsync',true,'internal_review_only'),
('Scroll Releases','Scroll','https://github.com/scroll-tech/scroll/releases.atom','atom','software_release','Scroll',true,'internal_review_only'),
('EigenLayer Contracts Releases','Eigen Labs','https://github.com/Layr-Labs/eigenlayer-contracts/releases.atom','atom','software_release','EigenLayer',true,'internal_review_only'),
('Starknet.js Releases','Starknet','https://github.com/starknet-io/starknet.js/releases.atom','atom','software_release','Starknet',true,'internal_review_only')
on conflict(feed_url) do update set
 feed_name=excluded.feed_name,publisher=excluded.publisher,feed_format=excluded.feed_format,
 content_category=excluded.content_category,ecosystem=excluded.ecosystem,
 attribution_required=excluded.attribution_required,usage_status=excluded.usage_status,
 is_active=true,updated_at=now();

update public.data_providers
set notes='Curated 23 official RSS/Atom feeds across Ethereum, Solana, Optimism, Arbitrum, Aave, Avalanche, Cosmos, Polygon, Starknet, Uniswap, Chainlink, Celestia, Sui, Aptos, NEAR, Polkadot, ZKsync, Scroll, EigenLayer and Wormhole. Poll every 30 minutes; store title, canonical source link, publication time and short internal review summary. No automatic project matching, evidence verification or public display. Attribution and redistribution terms are reviewed per source before any public use.',
updated_at=now()
where slug='official_project_feeds';
