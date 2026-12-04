# Official project announcement and release feeds

## Curated coverage

NEXORA currently polls 23 official RSS/Atom feeds. The feeds are sourced from official project foundations or their official development organizations.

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
| OP Labs | Optimism releases | https://github.com/ethereum-optimism/optimism/releases |
| Chainlink | Chainlink node/client releases | https://github.com/smartcontractkit/chainlink/releases |
| Celestia | Celestia application releases | https://github.com/celestiaorg/celestia-app/releases |
| Mysten Labs | Sui releases | https://github.com/MystenLabs/sui/releases |
| Aptos Labs | Aptos core releases | https://github.com/aptos-labs/aptos-core/releases |
| NEAR | NEAR protocol client releases | https://github.com/near/nearcore/releases |
| Parity Technologies | Polkadot SDK releases | https://github.com/paritytech/polkadot-sdk/releases |
| Matter Labs | ZKsync Era releases | https://github.com/matter-labs/zksync-era/releases |
| Scroll | Scroll client releases | https://github.com/scroll-tech/scroll/releases |
| Eigen Labs | EigenLayer contracts releases | https://github.com/Layr-Labs/eigenlayer-contracts/releases |
| Starknet | Starknet.js releases | https://github.com/starknet-io/starknet.js/releases |

## Expanded production sync

On 4 December 2026, all 23 feeds returned HTTP 200. The sync stored 241 entries with zero failed feeds or records. The first 12-feed run stored 131 entries; the expanded run added 110 additional entries. Counts represent unique feed/item records currently stored after idempotent upserts.

The worker accepts up to 40 entries per feed per run. The 241 records include up to 40 recent Ethereum Foundation blog entries and up to 10 entries from each GitHub release feed where available; feeds can legitimately return fewer entries or an empty release list.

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

Prioritize first-party security advisories, testnet and grant announcements, official governance forums, token distribution notices and audit disclosures. Add sources only after confirming the source is controlled by the project or its official development organization. Do not scrape third-party social platforms or republish their content without explicit permission.
