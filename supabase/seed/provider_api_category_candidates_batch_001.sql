-- NEXORA provider registry expansion: API categories batch 001
-- Purpose: register vetted integration candidates without activating unimplemented adapters.
-- All candidates remain inactive until endpoint tests, licence/redistribution review,
-- attribution requirements, quotas, and secure backend secret handling are confirmed.
-- Idempotent by provider slug.

insert into public.data_providers
(name,slug,provider_type,website_url,api_documentation_url,access_type,is_active,attribution_required,notes)
values
('Etherscan','etherscan','onchain_explorer','https://etherscan.io/','https://etherscan.io/api','api_key_free_and_paid_tiers_license_review',false,true,'Evaluation candidate for EVM explorer data: balances, transactions, token transfers, contract source/ABI/verification, gas and event logs across supported chains. Not connected to ingestion yet. Confirm current plan quotas, display attribution, caching, redistribution and commercial-use rights before enabling. API key must remain in backend secrets.'),
('L2BEAT','l2beat','layer2_risk_and_activity','https://l2beat.com/','https://api.l2beat.com/','documented_public_api_terms_review',false,true,'Evaluation candidate for L2 ecosystem intelligence: projects, contracts, tokens, total value secured, activity and interoperability endpoints. Public Swagger API documentation discovered. Not connected to ingestion yet. Confirm data licence, attribution, update cadence, caching and commercial redistribution terms before enabling.'),
('CryptoPanic','cryptopanic','crypto_news_aggregation','https://cryptopanic.com/','https://cryptopanic.com/developers/api/','plan_based_api_key_public_mode_terms_review',false,true,'Evaluation candidate for aggregated crypto news. API requires auth token and plan selection; documentation describes public mode for generic apps and recommends caching for high-traffic web apps. Confirm plan limits, source-link attribution, caching, redistribution and commercial rights before enabling.'),
('Blockscout','blockscout','multichain_onchain_explorer','https://www.blockscout.com/','https://docs.blockscout.com/devs/apis/rest','instance_dependent_or_pro_api_key_terms_review',false,true,'Evaluation candidate for open-source EVM explorer API coverage. API availability, authentication and rate limits vary by instance; Blockscout PRO API access requires a key. Do not assume all hosted instances permit unrestricted commercial use. Not connected to ingestion yet; validate target chains, current maintained API specification, provider terms and quotas before enabling.')
on conflict (slug) do update set
 provider_type=excluded.provider_type,
 website_url=excluded.website_url,
 api_documentation_url=excluded.api_documentation_url,
 access_type=excluded.access_type,
 is_active=false,
 attribution_required=excluded.attribution_required,
 notes=excluded.notes,
 updated_at=now();

-- Verification: exactly four candidates exist and remain inactive.
select name, slug, provider_type, access_type, is_active, attribution_required
from public.data_providers
where slug in ('etherscan','l2beat','cryptopanic','blockscout')
order by name;
