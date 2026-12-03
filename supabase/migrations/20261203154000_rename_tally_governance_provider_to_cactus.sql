update public.data_providers
set
  name = 'Cactus Governance (formerly Tally)',
  website_url = 'https://cactushq.xyz/',
  notes = 'Formerly Tally Governance; the platform was rebranded to Cactus under ScopeLift operation. Existing integration/API continuity was announced, but NEXORA has not completed authenticated API access. GraphQL endpoint currently configured in the deployed integration: https://api.tally.xyz/query. API key acquisition is currently blocked; keep provider inactive and do not mark data-live until the current Cactus operator confirms supported API credentials and an authenticated live test succeeds.',
  updated_at = now()
where slug = 'tally_governance'
  and name <> 'Cactus Governance (formerly Tally)'
