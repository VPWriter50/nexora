insert into public.official_project_feed_registry
(feed_name,publisher,feed_url,feed_format,content_category,ecosystem,attribution_required,usage_status,is_active)
values
('Cosmos Hub Gaia Releases','Cosmos','https://github.com/cosmos/gaia/releases.atom','atom','software_release','Cosmos',true,'internal_review_only',true),
('Osmosis Releases','Osmosis Labs','https://github.com/osmosis-labs/osmosis/releases.atom','atom','software_release','Osmosis',true,'internal_review_only',true),
('Fuel Core Releases','Fuel Labs','https://github.com/FuelLabs/fuel-core/releases.atom','atom','software_release','Fuel',true,'internal_review_only',true),
('dYdX Chain Releases','dYdX','https://github.com/dydxprotocol/v4-chain/releases.atom','atom','software_release','dYdX',true,'internal_review_only',true)
on conflict(feed_url) do update set
 feed_name=excluded.feed_name,publisher=excluded.publisher,feed_format=excluded.feed_format,
 content_category=excluded.content_category,ecosystem=excluded.ecosystem,
 attribution_required=true,usage_status='internal_review_only',is_active=true,updated_at=now();
