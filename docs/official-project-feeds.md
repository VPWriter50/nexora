# Official project announcement and release feeds

## Curated coverage

NEXORA currently polls 12 official RSS/Atom feeds spanning ten ecosystems/project families:

| Publisher / project | Feed purpose | Official source |
|---|---|---|
| Ethereum Foundation | Protocol, research, testnet and ecosystem announcements | https://blog.ethereum.org/en/feed.xml |
| Go Ethereum | Execution client releases | https://github.com/ethereum/go-ethereum/releases |
| Agave | Solana validator/client releases | https://github.com/anza-xyz/agave/releases |
| Uniswap | v4 core software releases | https://github.com/Uniswap/v4-core/releases |
| Offchain Labs | Arbitrum Nitro releases | https://github.com/OffchainLabs/nitro/releases |
| Aave | Aave V3 origin releases | https://github.com/aave/aave-v3-origin/releases |
| Ava Labs | AvalancheGo releases | https://github.com/ava-labs/avalanchego/releases |
| Cosmos | Cosmos SDK releases | https://github.com/cosmos/cosmos-sdk/releases |
| Polygon | Bor client releases | https://github.com/0xPolygon/bor/releases |
| Paradigm | Reth execution client releases | https://github.com/paradigmxyz/reth/releases |
| StarkWare | Cairo language releases | https://github.com/starkware-libs/cairo-lang/releases |
| Wormhole Foundation | Wormhole protocol releases | https://github.com/wormhole-foundation/wormhole/releases |

## First expanded production sync

On 4 December 2026, all 12 feeds returned HTTP 200. The sync stored 131 entries:
- 40 Ethereum Foundation blog posts
- 10 Go Ethereum releases
- 10 Agave releases
- 10 Arbitrum Nitro releases
- 10 AvalancheGo releases
- 10 Cairo language releases
- 10 Cosmos SDK releases
- 10 Polygon Bor releases
- 10 Reth releases
- 10 Uniswap v4 core releases
- 1 Aave V3 origin release
- 0 Wormhole releases in the feed response at that check

The 131 count is a first ingestion snapshot and includes 40 most recent Ethereum Foundation items plus up to 10 GitHub release entries for the other feeds. The worker's configured maximum is 40 entries per feed per run.

## Ingestion behavior

- Edge Function: `sync-official-project-feeds`
- Schedule: every 30 minutes.
- Sequential feed requests with a one-second delay.
- 20-second per-feed timeout and 5 MB response-size guard.
- Up to 40 newest entries per feed per run.
- Idempotent upsert by feed and publisher item identifier.
- Store title, canonical item URL, publication/update timestamps, short plain-text review snippet and feed category.
- Ingestion runs and per-feed HTTP health are recorded.

## Research quality safeguards

- Items begin with `review_status='unreviewed'`.
- No automatic project assignment.
- No automatic promotion into verified evidence.
- A release entry proves that the publisher posted a release notice; it does not verify all claims inside the release notes.
- Feed data is backend-only. RLS is enabled and browser roles have no table or view access.
- Each feed is marked `internal_review_only` until its licensing, caching, attribution and redistribution requirements are reviewed.
- The public Sources & credits page identifies the publishers and links to their official feeds/releases. The announcements themselves are not republished.

## Next expansion

Add sources only after verifying that the feed is controlled by the project or its official development organization. Prioritize security advisories, testnet announcements, grant programs and governance forums. Do not scrape third-party social platforms or republish their content without explicit permission.
