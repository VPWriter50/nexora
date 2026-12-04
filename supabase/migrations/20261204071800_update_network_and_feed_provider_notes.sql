update public.data_providers
set notes='27 curated official RSS/Atom feeds across protocol foundations and software repositories. Latest verified collection: 281 items from 27/27 feeds with zero failures. Items are internal review candidates only: no automatic project matching, no public redistribution, and no claim verification without human review. GitHub release-feed entries are credited on the Sources & Credits page.'
where slug='official_project_feeds';
update public.data_providers
set notes='Internal-only low-frequency Cosmos Hub telemetry through a shared public node selected via Cosmos Directory. Latest verified collection records block height, node version, sync status and peer count. This is not a Cosmos Hub-operated endpoint; no SLA or numeric rate limit is assumed. Hourly single-snapshot polling only; no public display or redistribution until rights and endpoint reliability are reviewed.'
where slug='cosmos_directory_rpc';
update public.data_providers
set notes='Public EVM chain metadata catalogue. Latest catalogue discovery returned 2,934 chain files; ingestion is checkpointed in 200-record batches every two minutes with a database worker lock to prevent overlapping runs. Repository is MIT licensed; preserve the MIT copyright and permission notice. Community-maintained metadata, not a security assessment. Public display remains disabled pending presentation and attribution review.'
where slug='ethereum_chain_registry';
