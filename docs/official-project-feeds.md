# Official project announcement and release feeds

## Curated coverage

NEXORA currently polls **27 official RSS/Atom feeds** sourced from project foundations or their official development organizations.

| Publisher / project | Feed purpose | Official source |
|---|---|---|
| Ethereum Foundation | Protocol, research, testnet and ecosystem announcements | https://blog.ethereum.org/en/feed.xml |
| Go Ethereum | Execution client releases | https://github.com/ethereum/go-ethereum/releases.atom |
| Agave | Solana validator/client releases | https://github.com/anza-xyz/agave/releases.atom |
| Uniswap | v4 core software releases | https://github.com/Uniswap/v4-core/releases.atom |
| Offchain Labs | Arbitrum Nitro releases | https://github.com/OffchainLabs/nitro/releases.atom |
| Aave | Aave V3 origin releases | https://github.com/aave/aave-v3-origin/releases.atom |
| Ava Labs | AvalancheGo releases | https://github.com/ava-labs/avalanchego/releases.atom |
| Cosmos | Cosmos SDK releases | https://github.com/cosmos/cosmos-sdk/releases.atom |
| Cosmos | Cosmos Hub Gaia releases | https://github.com/cosmos/gaia/releases.atom |
| Polygon | Bor client releases | https://github.com/0xPolygon/bor/releases.atom |
| Paradigm | Reth execution client releases | https://github.com/paradigmxyz/reth/releases.atom |
| StarkWare | Cairo language releases | https://github.com/starkware-libs/cairo-lang/releases.atom |
| Wormhole Foundation | Wormhole protocol releases | https://github.com/wormhole-foundation/wormhole/releases.atom |
| OP Labs | Optimism releases | https://github.com/ethereum-optimism/optimism/releases.atom |
| Chainlink | Chainlink node/client releases | https://github.com/smartcontractkit/chainlink/releases.atom |
| Celestia | Celestia application releases | https://github.com/celestiaorg/celestia-app/releases.atom |
| Mysten Labs | Sui releases | https://github.com/MystenLabs/sui/releases.atom |
| Aptos Labs | Aptos core releases | https://github.com/aptos-labs/aptos-core/releases.atom |
| NEAR | NEAR protocol client releases | https://github.com/near/nearcore/releases.atom |
| Parity Technologies | Polkadot SDK releases | https://github.com/paritytech/polkadot-sdk/releases.atom |
| Matter Labs | ZKsync Era releases | https://github.com/matter-labs/zksync-era/releases.atom |
| Scroll | Scroll client releases | https://github.com/scroll-tech/scroll/releases.atom |
| Eigen Labs | EigenLayer contracts releases | https://github.com/Layr-Labs/eigenlayer-contracts/releases.atom |
| Starknet | Starknet.js releases | https://github.com/starknet-io/starknet.js/releases.atom |
| dYdX | dYdX Chain releases | https://github.com/dydxprotocol/v4-chain/releases.atom |
| Fuel Labs | Fuel Core releases | https://github.com/FuelLabs/fuel-core/releases.atom |
| Osmosis Labs | Osmosis releases | https://github.com/osmosis-labs/osmosis/releases.atom |
| Starknet | Cairo language releases | https://github.com/starkware-libs/cairo-lang/releases.atom |

## Latest verified production checkpoint

On 4 December 2026, all **27 of 27** registered feeds returned HTTP 200. The database contains **283 feed/item records**, and all 27 registry rows are marked `internal_review_only`. The latest feed item timestamp observed in the database was 2026-12-04 12:30:39 UTC.

The counts are unique feed/item records stored after idempotent upserts. A successful HTTP response confirms that a feed endpoint responded; it does not certify the truth of release-note claims, the security of a project, or permission to republish feed content.

## Ingestion behavior

- Edge Function: `sync-official-project-feeds`
- Schedule: every 30 minutes.
- Sequential feed requests with a one-second delay.
- 20-second per-feed timeout and 5 MB response-size guard.
- Up to 40 newest entries per feed per run.
- Idempotent upsert by feed and publisher item identifier.
- Store title, canonical item URL, publication/update timestamps, short plain-text review snippet and feed category.
- Ingestion runs and per-feed HTTP health are recorded.

## Research quality and licensing safeguards

- Items begin with `review_status='unreviewed'`.
- No automatic project assignment.
- No automatic promotion into verified evidence.
- A release entry proves only that the publisher posted a release notice; it does not verify all claims inside the release notes.
- Feed data is backend-only. RLS is enabled and browser roles have no table or view access.
- Each feed is marked `internal_review_only` until its licensing, caching, attribution and redistribution requirements are reviewed.
- The public Sources & credits page identifies publishers and links to official feeds/releases. The announcements themselves are not republished.

## Next expansion

Prioritize first-party security advisories, testnet and grant announcements, official governance forums, token distribution notices and audit disclosures. Add sources only after confirming the source is controlled by the project or its official development organization. Do not scrape third-party social platforms or republish their content without explicit permission.
