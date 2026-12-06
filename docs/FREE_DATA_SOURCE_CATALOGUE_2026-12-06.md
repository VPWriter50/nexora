# NEXORA Free Data Source Catalogue
**Research snapshot:** 6 December 2026  
**Repository branch:** `design/a-to-z-intelligence-ux`  
**Purpose:** identify zero-cost or public sources that may support NEXORA's current and planned product areas. This is a discovery register, not permission to ingest, republish, or commercially exploit any source.

## 1. Decision rules

A source is evaluated on four separate questions: (1) can we access it without payment, (2) may we store/cache it, (3) may we display or redistribute its data to NEXORA users, and (4) may we use it in a commercial product? API access alone answers none of questions 2–4.

| Status | Meaning | Engineering rule |
|---|---|---|
| **GREEN — licence identified** | Primary-source terms explicitly support the proposed commercial reuse, subject to attribution and scope | Eligible for a small, isolated proof-of-concept after schema, freshness and attribution review |
| **AMBER — terms review** | Free access exists, but commercial display, caching, redistribution, derivative use, or dataset-specific terms are unclear | Catalogue only; no ingestion or customer display |
| **RED — blocked** | Known non-commercial restriction, prohibited reuse, or written permission required | Do not call or integrate for NEXORA commercial use |
| **GREY — source-dependent** | Aggregator contains records under different upstream licences, or the publisher does not provide a clear blanket licence | Preserve per-record provenance and licence; exclude uncertain records |

**No source in this document is automatically approved for production.** Even GREEN sources require a source-specific data contract, attribution implementation, rate-limit plan, retention policy, security review, and owner approval before integration.

## 2. Product coverage map

| NEXORA product area / feature family | Source families to discover |
|---|---|
| Ecosystems, project directory, project profiles | Official project sites, documentation, GitHub, Electric Capital taxonomy, L2BEAT, Wikidata |
| Research dossiers, whitepapers, teams, backers, funding | Official disclosures, SEC EDGAR, GLEIF, project announcements, public filings, OpenAlex for research context |
| Tokens, markets, exchange listings, market history | Licensed market-data APIs, exchange public market endpoints, issuer token disclosures; existing CoinGecko/CMC feeds remain gated |
| On-chain intelligence, chains, wallets, contracts, transactions | Chain foundation registries, public RPCs, block explorers, mempool.space, chain-specific public datasets |
| DeFi, protocols, TVL, pools, yields, bridges | Protocol official dashboards/APIs, L2BEAT, GeckoTerminal, DefiLlama (permission gate), chain data |
| Governance, DAOs, proposals, votes, delegates | Official governance forums, Snapshot, on-chain governance contracts, project GitHub |
| Fundraising, launches, airdrops, testnets, campaigns | Official project announcements, launchpad disclosures, grant programmes, foundation ecosystems, public filings |
| Security, audits, incidents, exploits, vulnerabilities | NVD, CISA KEV, CVE, OSV, GitHub Advisory Database, official audit reports and incident disclosures |
| Research reports, news, knowledge graph, citations | Official project blogs/docs, OpenAlex, Wikidata, public regulator releases, RSS feeds |
| Macro, FX, sector context, market sentiment | IMF, World Bank, central banks, national statistics offices; Alternative.me only with required attribution and policy checks |
| Data quality, source verification, ingestion health | Provider status pages, official changelogs, source metadata, signed/versioned datasets |

## 3. Candidate source register

### A. Strong open-data candidates (GREEN, subject to scoped review)

| Source | Data / NEXORA use | Free access | Reuse position and caveats | Priority |
|---|---|---|---|---|
| [GLEIF LEI data](https://www.gleif.org/en/lei-data/access-and-use-lei-data) | Legal entity identity, LEI, parent/ownership reference data for project companies, investors and institutions | Free search, API and downloadable files | GLEIF's terms state CC0 1.0 for LEI reference data. Preserve source, record timestamp and entity-matching confidence. | P1 |
| [OpenAlex API](https://help.openalex.org/api/) | Research papers, authors, institutions, topics and citations for research dossiers | Free API; free key increases usage allowance | OpenAlex states all data is CC0 and may be stored, displayed and redistributed commercially. Underlying linked full-text works remain separately copyrighted; ingest metadata, not article text, unless separately licensed. | P2 |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) | Canonical entity identifiers, aliases, websites, founders/organizations where sourced, cross-reference graph | Free SPARQL/API and dumps | Structured data is CC0. Wikidata statements are not proof; retain statement references, retrieval time and confidence. Text in other namespaces has different licensing. | P2 |
| [SEC EDGAR APIs](https://www.sec.gov/edgar/sec-api-documentation) | US company filings, XBRL financial facts, issuer identity, fundraising/securities disclosures | Free, no API key | SEC says government-created content and EDGAR public filings are free to access and reuse. Follow fair-access rules (currently 10 requests/sec), identify the client, and exclude third-party copyrighted exhibits where rights differ. | P1 |
| [World Bank Data Catalog](https://datacatalog.worldbank.org/public-licenses) | Country, macroeconomic, financial inclusion and development indicators for market context | Free datasets and API access | Default World Bank-produced datasets are generally CC BY 4.0, but each dataset page may specify another licence. Attribute and record dataset-specific terms. General World Bank API terms may restrict commercial use of materials outside covered datasets. | P2 |
| [CISA Known Exploited Vulnerabilities](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | Known exploited software vulnerabilities relevant to infrastructure and security risk | Free public catalogue/download | Candidate for commercial reuse; confirm current catalogue licence and required notices at ingestion time. Do not imply a crypto project is vulnerable merely because a dependency appears in a catalogue. | P1 |
| [NIST NVD](https://nvd.nist.gov/developers) | CVE records, CVSS, CWE/CPE mappings and vulnerability context | Free API and feeds; API key may improve limits | US government data is generally public domain, but third-party content and logos may have separate rights. Respect API key/rate limits and include NVD non-endorsement notice where required. | P1 |
| [Electric Capital Open Dev Data](https://github.com/electric-capital/open-dev-data) | Ecosystem taxonomy and developer activity context | Public repository and datasets | Repository states data/documentation are CC BY 4.0 and code MIT. Attribute “Open Dev Data by Electric Capital”; distinguish data from code and note methodology/coverage limitations. | P1 |
| [UN Comtrade Public API](https://comtrade.un.org/en/api-docs) | Cross-border merchandise trade and country/commodity context for macro/market research | Public preview API without key, limited to 500 rows | API access is free for preview; dataset reuse, attribution and redistribution terms need confirmation before product display. Bulk and async APIs are paid. | P2 |

### B. Free access, but commercial/product rights need confirmation (AMBER)

| Source | Data / NEXORA use | Free access signal | Why it remains gated | Priority |
|---|---|---|---|---|
| [CoinMarketCap API](https://coinmarketcap.com/api/faq/) | Token listings, market metrics and asset reference | Keyless subset; Basic free tier advertises 15,000 monthly credits | Account/API terms restrict copying, aggregation and third-party availability absent authorization. Obtain written confirmation of commercial display, caching and redistribution rights for the exact plan. Existing snapshots stay gated. | P0 |
| [Binance public market APIs](https://developers.binance.com/docs/binance-spot-api-docs) | Exchange prices, trades, candles, symbols and market depth | Public market endpoints available without trading credentials | Exchange API access and market-data display/redistribution rights are distinct. Review current terms, geographic availability and product display permissions. No trading/account endpoints needed. | P1 |
| [Coinbase Exchange API](https://docs.cdp.coinbase.com/exchange/docs) | Exchange market candles, ticker and product metadata | Public market endpoints documented | Confirm current data licence, commercial display and caching rules. Do not use account/trading scopes. | P1 |
| [Kraken API](https://docs.kraken.com/api/) | Exchange market data and asset pairs | Public market endpoints documented | Review API terms and commercial display rights; public access is not blanket redistribution permission. | P1 |
| [mempool.space API](https://mempool.space/docs/api) | Bitcoin blocks, mempool, fee estimates, mining and network metrics | Public REST/WebSocket API; no key for ordinary access | Rate limits and reuse/commercial terms need primary-source confirmation. Start with low-volume, attributed metadata only after review. | P1 |
| [L2BEAT API](https://api.l2beat.com/) | L2 project directory, TVS, activity, interoperability and contracts | Public API documentation | Confirm data licence, attribution and redistribution rights; data methodology and project risk classifications must be preserved. | P1 |
| [Snapshot](https://docs.snapshot.box/) | DAO spaces, proposals, votes and governance activity | Public GraphQL/API ecosystem | Confirm API terms and dataset reuse rights. Preserve proposal/space identifiers, timestamps, strategy context and voting-power methodology. | P1 |
| [GitHub REST API](https://docs.github.com/en/rest) | Official project repositories, releases, commits, tags, security advisories and developer signals | Public unauthenticated access; 60 requests/hour; authenticated limits are higher | API terms govern API use, but repository contents are governed by each repository's licence (or copyright if no licence). Do not treat API access as a licence to republish code, README text, user profiles or issues. | P1 |
| [OSV.dev](https://osv.dev/) | Open-source dependency vulnerability records and affected version ranges | Public API and database | Aggregates upstream sources with differing licences. Track record IDs/provenance and apply the upstream licence per record; GHSA and other sources may carry attribution obligations. | P1 |
| [GitHub Advisory Database](https://github.com/advisory-database) | Security advisories for packages and dependencies | Public repository/API | Database content carries CC BY 4.0 according to repository licensing; include attribution and link, and avoid copying advisory prose unless rights are confirmed. | P1 |
| [Alternative.me Fear & Greed](https://alternative.me/crypto/fear-and-greed-index/) | Crypto sentiment indicator | Free public API | Attribution is required adjacent to the value; verify current terms and exact commercial-use conditions before display. | P2 |
| [Frankfurter](https://www.frankfurter.app/) | Reference FX rates for research context | Free public API | Verify underlying central-bank data rights, service terms, rate limits and caching before product use. Do not present as executable FX quotes. | P2 |
| [Coin Metrics Community API](https://docs.coinmetrics.io/) | On-chain and market reference metrics | Free community endpoints | Community access is described as non-commercial; do not use for NEXORA commercial product without a commercial licence. | RED |
| [DefiLlama](https://docs.llama.fi/) | TVL, protocol, chain, stablecoin, bridge and yield data | Public endpoints/docs | Existing NEXORA review has not established commercial redistribution permission. Keep disabled until written permission or a clear applicable licence. | RED |
| [The Graph](https://thegraph.com/docs/) | Indexed subgraph data for protocol metrics and governance | Developer access may require a key or paid gateway | Existing NEXORA review found gateway terms limiting redistribution, third-party use and competing products. Keep provider inactive pending written permission. | RED |
| [Etherscan](https://etherscan.io/terms) | Explorer, contract, transaction and token data | Some public endpoints/free tiers | Current API/general terms restrict commercial use, redistribution, automated collection and AI/dataset uses without permission. Do not call authenticated endpoints or expand existing ingestion pending written permission. | RED |
| [CoinGecko API](https://www.coingecko.com/en/api) | Token markets, asset metadata and history | Free Demo tier | Official FAQ states Demo does not include commercial rights; paid terms also constrain redistribution and impose retention/deletion requirements. Existing free-plan snapshots remain withheld from commercial/public use. | RED |
| [CoinPaprika](https://coinpaprika.com/api/) | Asset market and reference data | Free plan | Current Free plan is personal-use-only; not eligible for NEXORA commercial use. Do not call or ingest. | RED |
| [World Bank general APIs](https://www.worldbank.org/ext/en/legal/terms-conditions) | API-accessible materials not covered by open dataset terms | Free API access | General terms restrict commercial uses of materials outside the specific dataset licence. Only use individual datasets with explicit open licences. | AMBER |
| [IMF Data](https://www.imf.org/en/About/copyright-and-terms) | Macro, balance-of-payments, FX and financial statistics | Public datasets/API access | IMF permits reuse of specified data with attribution but asks users to request permission for potential commercial reuse. Obtain written permission for customer-facing commercial use. | AMBER |
| [Companies House API](https://developer.company-information.service.gov.uk/) | UK company identity, officers, filings and status | Free developer access | Check API terms and specific dataset/open-government licence; personal data and bulk reuse restrictions require special care. | AMBER |
| [OpenCorporates](https://opencorporates.com/) | Global company identity and registry cross-reference | Some free search/API access | Commercial API/bulk data licensing applies; free access is not permission for a commercial due-diligence product. | AMBER |
| [OpenSanctions](https://www.opensanctions.org/) | Sanctions, PEP and adverse-media entity matching | Free for non-commercial use | Commercial users need a data licence. Do not ingest into a commercial NEXORA risk score without licensing. | RED |

### C. Official-source and public-record discovery (GREY / source-by-source)

These sources are valuable for evidence-backed project research. Prefer storing a canonical URL, publisher, title, publication date, retrieval time, document hash and short factual metadata. Do not copy full text, scrape at scale, or republish documents unless the source's licence permits it.

| Source family | Examples / endpoints to catalogue | NEXORA use | Gate |
|---|---|---|---|
| Project primary sources | Official websites, docs, whitepapers, blogs, changelogs, GitHub orgs, foundation announcements | Project profile, roadmap, tokenomics, team and launch claims | Per-site terms and copyright; prefer links and short factual metadata |
| Chain foundations | Ethereum, Bitcoin, Solana, Cosmos, Polkadot and other foundation docs, chain registries and improvement proposals | Ecosystem coverage, protocol upgrades, network references | Dataset and repository licences differ; verify per publisher |
| Governance portals | Official DAO forums, governance subdomains, Snapshot spaces, on-chain proposal contracts | Proposal discovery, voting, delegates and governance history | Per-platform API terms; keep source-specific voting method and block height |
| Launchpads and accelerators | Official launchpad project pages, accelerator cohorts, incubator portfolios and demo-day pages | Fundraising, launches and project discovery | No scraping behind login; link to original announcement; terms vary |
| Grants and public funding | Ecosystem grant portals, Gitcoin programme pages, foundation grant announcements, public grant award datasets | Funding rounds, grants and ecosystem support | Verify whether awards are complete, announced, proposed or merely applications |
| Security disclosures | Project incident reports, audit PDFs, bug bounty disclosures, post-mortems and official status pages | Security dossier, incident timeline and audit references | Do not infer safety from absence of reports; respect confidential/embargoed disclosures |
| Regulators and public filings | SEC, official regulator registers, court decisions, official enforcement notices | Entity verification, regulatory status, fundraising context | Jurisdiction-specific reuse and personal-data review |
| Academic and technical research | OpenAlex metadata, arXiv, Crossref, Zenodo, institutional repositories | Research citations and technical context | Metadata may be open while article/document text has separate copyright |
| RSS and Atom feeds | Official project news, release feeds, foundation announcements, regulator news | News monitoring and source freshness | Respect feed terms, polling limits, excerpts and copyright |

## 4. Additional datasets to investigate by feature

### Project intelligence and ecosystem mapping
- Electric Capital Open Dev Data — developer/ecosystem taxonomy; CC BY 4.0.
- L2BEAT — L2 directory and TVS/activity; API rights review required.
- Wikidata — CC0 entity identifiers and structured facts.
- Official project docs, release notes, GitHub releases and foundation announcements.
- OpenAlex — CC0 research metadata for papers and institutional context.
- GLEIF — CC0 legal-entity identity for incorporated organizations.

### Markets and token intelligence
- Licensed provider feeds first; CoinGecko Demo remains RED, CoinMarketCap remains AMBER pending exact rights.
- Public exchange endpoints (Binance, Coinbase, Kraken) are candidates, not approved redistributable datasets.
- Project-issued token contracts and official token disclosures can enrich identity but are not a substitute for independent price data.
- Do not use Coin Metrics Community API for commercial NEXORA while its community licence remains non-commercial.

### On-chain and network intelligence
- mempool.space for Bitcoin network telemetry (AMBER).
- L2BEAT for L2 project/activity/TVS data (AMBER).
- Chain foundation registries and official improvement proposal repositories (GREY).
- Public RPC endpoints may be free but often have rate limits, no SLA and terms; never assume unlimited commercial use.
- Etherscan and The Graph remain RED pending permission.

### Governance
- Snapshot spaces/proposals/votes (AMBER).
- Official governance forums and on-chain proposal contracts (GREY).
- Store proposal IDs, source URL, chain/block number, snapshot timestamp, voting strategy, quorum and status. Never compare raw vote totals without explaining the voting method.

### Funding, launch, airdrop and testnet intelligence
- Official foundation grant announcements and award databases.
- Official launchpad and accelerator portfolio pages.
- Official project blog, docs, GitHub release and social announcement links.
- SEC EDGAR for relevant US securities disclosures.
- Public grant and procurement portals where the dataset has an explicit open licence.
- Do not treat an airdrop rumour, testnet task, grant application or fundraising target as a confirmed award/round. Capture evidence status and date.

### Security and risk
- NVD, CISA KEV and CVE Program datasets.
- OSV.dev and GitHub Advisory Database with per-record upstream licence tracking.
- Official project audits, incident disclosures and status pages.
- Security-vendor feeds are often proprietary; exclude them unless licensed.
- A missing vulnerability record is not evidence that a project is secure.

### Macro and research context
- World Bank datasets under CC BY 4.0 where dataset page confirms.
- IMF data with attribution and commercial permission review.
- UN Comtrade public preview for limited trade statistics; commercial reuse review required.
- OpenAlex CC0 metadata.
- Central-bank, national statistics and regulator datasets only where the individual dataset licence permits the intended use.

## 5. Existing NEXORA provider decisions carried forward

The following are inherited from the latest NEXORA provider/data audit and are intentionally not changed by this catalogue:

| Provider / integration | Current decision |
|---|---|
| CoinGecko Demo snapshots | Keep stored data gated from public/commercial product display until a suitable commercial licence is obtained |
| CoinMarketCap snapshots | Keep gated until exact account/API agreement confirms display, storage and redistribution rights |
| Etherscan | Do not expand or call authenticated endpoints; written permission required |
| The Graph | Keep provider inactive; written permission required |
| DefiLlama | Keep withheld pending written permission or verified licence |
| CoinPaprika Free | Do not use for commercial NEXORA |
| Alternative.me | Attribution and terms check before customer-facing use |
| Frankfurter | Underlying data and service terms review before customer-facing use |
| GitHub | Use public API cautiously; respect API terms and each repository's own content licence |

No keys, secrets or credentials were read. No provider endpoints were invoked. No database rows, secrets, Edge Functions, provider activation flags or production settings were changed.

## 6. Recommended source architecture

Every source record should carry:

- `source_id`, provider, dataset name, canonical documentation URL and terms URL
- `access_mode`: public / keyless / free-key / account / paid
- `licence_id`, licence URL, terms checked date, commercial-use status
- rights flags: `store_allowed`, `cache_allowed`, `display_allowed`, `redistribute_allowed`, `derivative_allowed`, `ai_training_allowed`
- attribution text and required placement
- rate limits, fair-use policy, pagination and authentication requirements
- coverage, update frequency, known gaps, historical depth and service status
- record-level upstream provenance for aggregators
- last checked timestamp, reviewer, approval status and evidence URL
- retention/deletion conditions and provider termination consequences

**Default deny:** any unknown or missing rights flag must be false. Rights must be enforced at dataset and record level, not only at provider level. Separate ingestion, internal research, authenticated workspace display and public/customer-facing display permissions.

## 7. Prioritised next steps

1. **P0 — Resolve existing market-data rights:** CoinMarketCap account/API terms; CoinGecko commercial plan; document whether existing snapshots can be retained internally, displayed, cached or redistributed.
2. **P0 — Build the source registry:** add source metadata and rights flags to the internal catalogue/data model; no provider activation.
3. **P1 — Start with low-rights-risk open datasets:** GLEIF CC0, Wikidata CC0, OpenAlex CC0, Electric Capital CC BY 4.0, SEC EDGAR public filings, and carefully scoped NVD/CISA datasets.
4. **P1 — Governance and L2 source validation:** confirm Snapshot and L2BEAT terms, methodology and source attribution before fixtures/adapters.
5. **P1 — Network-source validation:** confirm mempool.space and chain-foundation terms; avoid Etherscan/The Graph pending permission.
6. **P2 — Funding and project-source discovery:** create a curated official-source directory by ecosystem, launchpad, foundation and regulator; link rather than copy.
7. **P2 — Macro context:** validate World Bank dataset-specific CC BY 4.0 and obtain IMF/UN Comtrade commercial-use clarity.
8. **Only after review:** implement isolated adapters and synthetic fixtures; then seek owner approval for a limited, non-production proof-of-concept.

## 8. Explicit non-goals

This catalogue does not authorise live API calls, new secrets, provider activation, production ingestion, database migrations, public display, paid subscriptions, provider outreach, legal representations, or deployment. It does not certify a source as accurate, complete, independent, or suitable for investment decisions. A “free” source may impose costs through compute, storage, bandwidth, rate limits, maintenance or legal review.

## 9. Research references reviewed

Primary-source documentation and terms consulted for this snapshot:

- CoinGecko API and commercial-use FAQ: https://www.coingecko.com/en/api and https://support.coingecko.com/hc/en-us/articles/4538771776153-Does-CoinGecko-offer-commercial-licensing-for-its-API
- CoinMarketCap API FAQ and terms: https://coinmarketcap.com/api/faq/ and https://coinmarketcap.com/terms/
- GitHub REST API rate limits and API terms: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api and https://docs.github.com/en/site-policy/github-terms/github-terms-of-service
- SEC EDGAR APIs, fair access and reuse: https://www.sec.gov/edgar/sec-api-documentation, https://www.sec.gov/developer, https://www.sec.gov/about/webmaster-frequently-asked-questions
- GLEIF LEI data terms and CC0: https://www.gleif.org/en/meta/lei-data-terms-of-use
- OpenAlex API and CC0: https://help.openalex.org/api/ and https://openalex.org/transparency
- Wikidata structured data licensing: https://www.wikidata.org/wiki/Wikidata:Licensing
- World Bank dataset licences and API terms: https://datacatalog.worldbank.org/public-licenses and https://www.worldbank.org/ext/en/legal/terms-conditions
- IMF copyright and data use: https://www.imf.org/en/About/copyright-and-terms
- UN Comtrade API documentation: https://comtrade.un.org/en/api-docs
- L2BEAT API: https://api.l2beat.com/
- Electric Capital Open Dev Data licence: https://github.com/electric-capital/open-dev-data
- NIST NVD: https://nvd.nist.gov/developers
- CISA KEV: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
- GitHub Advisory Database: https://github.com/advisory-database
- OSV: https://osv.dev/
- Etherscan terms: https://etherscan.io/terms
- The Graph documentation: https://thegraph.com/docs/
- Snapshot documentation: https://docs.snapshot.box/
- mempool.space API docs: https://mempool.space/docs/api

**Research limitation:** this is a broad first-pass catalogue, not an exhaustive global inventory. Terms can change and some sources require jurisdiction-specific review. Re-check primary terms immediately before any integration or commercial launch.


## 10. Expanded discovery backlog — additional candidates (not approved)

The following expands coverage across the full NEXORA feature surface. Unless a specific open licence is stated below, treat each entry as AMBER/GREY and do not ingest until its publisher's current terms are reviewed.

### Chain registries, RPC and explorer infrastructure

| Candidate | Potential coverage | Initial status | Required check |
|---|---|---|---|
| [Chainlist](https://chainlist.org/) / [ChainID registry](https://github.com/ethereum-lists/chains) | EVM chain IDs, RPC references, explorers, native currency and network metadata | GREY | Repository licence applies to repository data only; verify each RPC endpoint's own terms, operator, privacy and rate limits |
| [Ethereum execution specifications](https://github.com/ethereum/execution-specs) | Ethereum protocol specifications and execution-layer changes | GREEN for repository content under its stated licence; verify exact files | Separate code/spec licence from third-party assets; use for protocol facts, not live chain data |
| [Blockscout](https://docs.blockscout.com/) | Open-source explorer APIs for blocks, transactions, contracts and tokens | AMBER | Open-source software licence does not automatically license hosted instance data or grant unlimited API use |
| [Solana JSON RPC](https://solana.com/docs/rpc) | Solana account, block, transaction and program data | AMBER | Public RPC is shared infrastructure; confirm endpoint operator terms, rate limits and commercial usage; consider self-hosted node costs |
| [Cosmos LCD / CometBFT RPC](https://docs.cosmos.network/) | Cosmos chain state, validators, blocks and governance | AMBER | Each chain's endpoint/operator terms differ; maintain chain-specific provenance and rate controls |
| [Bitcoin Core RPC](https://bitcoincore.org/en/doc/) | Self-verified Bitcoin node data | GREEN for software; dataset is generated by own node | Requires own node, disk, bandwidth and maintenance; software licence is not a hosted free data service |
| [Beaconcha.in](https://beaconcha.in/api) | Ethereum consensus-layer validators, epochs and beacon-chain data | AMBER | API limits, attribution, commercial display and caching terms need confirmation |
| [Blockchair](https://blockchair.com/api/docs) | Multi-chain explorer and analytics | AMBER | Free/demo limits and commercial redistribution rights must be checked; do not assume free API is product-licensed |

### DeFi, pools, bridges and protocol metrics

| Candidate | Potential coverage | Initial status | Required check |
|---|---|---|---|
| [GeckoTerminal API](https://www.geckoterminal.com/dex-api) | DEX pools, token pairs, pool liquidity and trades | AMBER | Confirm terms, rate limits, commercial display and caching; distinguish pool data from CoinGecko licensing |
| [Uniswap subgraph / protocol docs](https://docs.uniswap.org/) | Pool, swap, liquidity and protocol data | AMBER | Subgraph host terms and underlying chain/indexer terms; do not use The Graph gateway until its separate permission gate clears |
| [Aave governance and protocol docs](https://aave.com/docs) | Markets, reserves, governance and protocol parameters | GREY | Official facts and open-source code have different licences; link to source and capture block/time |
| [Maker/Sky governance](https://vote.makerdao.com/) | Proposals, executive votes, parameters and governance | GREY | Confirm portal/API terms and on-chain contract source; voting power and proposal state are block-specific |
| [Compound governance](https://www.comp.xyz/) | Forum proposals, governance discussion and on-chain votes | GREY | Forum content terms, API and on-chain records are distinct; link rather than reproduce discussion |
| [L2BEAT bridges and scaling](https://l2beat.com/) | L2 and bridge risk, contracts, TVS and activity | AMBER | Methodology, attribution, API and data redistribution rights review |
| [Dune public queries](https://docs.dune.com/) | Community dashboards and query results | AMBER | Query visibility does not grant commercial redistribution rights; API plan, query author rights and dataset source licences need review |
| [Flipside Crypto](https://docs.flipsidecrypto.xyz/) | Curated blockchain analytics and SQL datasets | AMBER | Confirm free tier, API terms, commercial display and third-party dataset licences |
| [OpenBlock Labs / ecosystem dashboards](https://www.openblocklabs.com/) | Ecosystem incentives, DeFi and network analytics | AMBER | Confirm dataset/API availability and commercial reuse; no blanket permission assumed |

### Fundraising, launches, grants and ecosystem programmes

| Candidate | Potential coverage | Initial status | Required check |
|---|---|---|---|
| [Gitcoin Grants](https://grants.gitcoin.co/) | Grant rounds, projects, allocations and matching data | AMBER | Public visibility does not equal API/data redistribution rights; review Gitcoin terms and round-specific data licences |
| [Ethereum Foundation Ecosystem Support](https://esp.ethereum.foundation/) | Grants, recipients, programme announcements | GREY | Official announcement links and facts; avoid bulk scraping and verify page terms |
| [Solana Foundation grants](https://solana.org/grants) | Grant programmes and award announcements | GREY | Confirm current programme pages and reuse terms; distinguish application from award |
| [Starknet grants](https://www.starknet.io/) | Ecosystem funding, grants and project announcements | GREY | Official source links and terms; record award date and status |
| [Arbitrum governance grants](https://forum.arbitrum.foundation/) | DAO funding proposals, decisions and grant programmes | GREY | Forum terms and on-chain execution must both be checked |
| [Optimism governance](https://gov.optimism.io/) | RetroPGF, grants and governance allocations | GREY | Forum, grants and on-chain records may have different licences; record proposal and round identifiers |
| [Polygon grants/ecosystem](https://polygon.technology/) | Ecosystem funding and partner announcements | GREY | Official page terms; verify that announcements represent confirmed funding |
| [Public procurement portals](https://www.data.gov.in/) | Government grants, tenders and contracts (jurisdiction-dependent) | GREY | Dataset-specific licence and personal/commercial data restrictions; India Open Government Data platform provides dataset licences per record |

### Research, publications and standards

| Candidate | Potential coverage | Initial status | Required check |
|---|---|---|---|
| [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) | DOI metadata, citations, publication and funder references | AMBER | Metadata is broadly accessible, but individual publisher abstracts/full text retain their own rights; verify Crossref terms and rate etiquette |
| [arXiv API](https://info.arxiv.org/help/api/index.html) | Preprints and technical research discovery | GREY | Metadata, abstracts and full text may have different licences; use metadata and link to paper unless the paper's licence is explicit |
| [Zenodo API](https://developers.zenodo.org/) | Research datasets, software releases and archived reports | GREY | Each deposit has its own licence; store licence per record and respect restricted/embargoed files |
| [OpenAIRE](https://graph.openaire.eu/) | Research outputs, projects, organizations and funding links | AMBER | Confirm API terms and record-level rights; linked full-text material is separately licensed |
| [ROR](https://ror.org/) | Research organization identifiers and metadata | GREEN candidate | ROR data is openly licensed (CC0); verify current terms and version before ingestion |
| [ORCID Public API](https://info.orcid.org/documentation/api-tutorials/api-tutorial-read-data-on-a-record/) | Researcher identifiers and public researcher record fields | AMBER | Public API terms, rate limits and user privacy; do not republish restricted or non-public profile fields |
| [IETF RFC Editor](https://www.rfc-editor.org/) | Internet standards and technical references | GREY | Standards text may have specific permissions; link and cite rather than mirror without review |

### Regulatory, legal and company identity

| Candidate | Potential coverage | Initial status | Required check |
|---|---|---|---|
| [EUR-Lex](https://eur-lex.europa.eu/) | EU regulations, directives, decisions and case law | GREEN candidate for official legal texts | EU legal texts are generally reusable subject to EU reuse notice; third-party content and database/API terms may differ |
| [India Code](https://www.indiacode.nic.in/) | Indian central Acts and legislation | GREY | Confirm website/database terms and government copyright/reuse policy; link to authoritative text |
| [data.gov.in](https://www.data.gov.in/) | Indian government datasets and APIs | GREEN only where dataset explicitly carries OGL-India | Dataset-specific licence, exclusions, attribution and update status required |
| [RBI DBIE](https://dbie.rbi.org.in/) | Indian macro, banking, FX and financial statistics | AMBER | Confirm reuse and commercial redistribution rights for each dataset; cite RBI and preserve release vintage |
| [BIS statistics](https://www.bis.org/statistics/) | Global banking, credit, derivatives and financial statistics | AMBER | Dataset-specific terms and third-party source restrictions need review |
| [GLEIF API](https://www.gleif.org/en/lei-data/gleif-api) | LEI entity and ownership reference | GREEN candidate (CC0 data) | Distinguish open LEI reference data from third-party corporate data; retain LEI status and last-updated timestamp |
| [OpenSanctions](https://www.opensanctions.org/) | Sanctions and PEP matching | RED for commercial use absent paid licence | Do not call for NEXORA commercial risk screening on the free/non-commercial terms |
| [OFAC sanctions lists](https://ofac.treasury.gov/sanctions-list-service) | US sanctions list files | AMBER | Public access is available; confirm reuse, screening obligations, list versioning and legal disclaimers before product use |
| [UN Security Council sanctions lists](https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list) | UN consolidated sanctions list | AMBER | Verify UN terms, updates and jurisdictional screening requirements; not a substitute for legal compliance advice |

### Data quality and source reliability

| Candidate | Potential coverage | Initial status | Required check |
|---|---|---|---|
| Official provider status pages and changelogs | Outages, schema changes, data delays and deprecations | GREY | Store links and observed status only; follow each site's polling and reuse terms |
| [IANA registries](https://www.iana.org/protocols) | Protocol parameters, identifiers and registries | GREEN candidate | Check registry-specific terms and attribution; avoid confusing IANA registry facts with third-party content |
| [Unicode CLDR](https://cldr.unicode.org/) | Locale, currency and territory display metadata | GREEN candidate (Unicode licence) | Follow Unicode licence and notices; useful for localisation and display, not financial rates |
| [ISO 4217 currency list](https://www.iso.org/iso-4217-currency-codes.html) | Currency codes and names | AMBER | ISO standards content may be copyrighted; use a properly licensed public implementation or official data permission |
| [IETF / W3C registries](https://www.w3.org/TR/) | Standards and technical vocabularies | GREY | Per-document licence; link and cite authoritative source |

## 11. Source-to-feature implementation order

| Order | Feature slice | First sources to validate | Why this order |
|---|---|---|---|
| 1 | Entity resolution and project dossier | GLEIF, Wikidata, OpenAlex, official project sources, GitHub metadata | High research value, stable identifiers and no dependency on market-data licensing |
| 2 | Security and audit references | NVD, CISA KEV, CVE, OSV with record-level licences, official audit links | Adds verifiable risk evidence while preserving source-level provenance |
| 3 | Governance intelligence | Snapshot, official forums, on-chain governance contracts | Extends existing governance schema; methodology and source mapping can be made explicit |
| 4 | Ecosystem/network explorer | Electric Capital, L2BEAT, chain registries, Blockscout, mempool.space | Broad network coverage, but hosted endpoint terms and rate limits need validation |
| 5 | Funding and opportunity discovery | Foundation grants, Gitcoin, official launchpads, project feeds, SEC EDGAR | Evidence-first event tracking; manual curation can precede automation |
| 6 | Markets and DeFi metrics | CoinMarketCap rights resolution, exchange endpoints, GeckoTerminal, DefiLlama permission | Highest licensing risk and existing data is already gated; do not make this the first integration |
| 7 | Macro and cross-border context | World Bank, Eurostat, ECB, GLEIF, IMF, UN Comtrade, RBI | Adds context without presenting macro series as investment recommendations |

## 12. Source acceptance checklist

Before a source can move from discovery to an adapter, record all of the following:

- [ ] Official documentation and terms URL captured; terms date and reviewer recorded
- [ ] Access method, free quota, authentication and rate limits confirmed
- [ ] Commercial product use explicitly allowed for the exact dataset and plan
- [ ] Storage, cache duration, historical retention and deletion-on-termination rules confirmed
- [ ] Public display, derived metrics, export/download and redistribution rights separately checked
- [ ] Attribution wording and placement implemented
- [ ] Upstream record-level licences retained for aggregators
- [ ] Personal data, sanctions data, copyright and jurisdictional issues reviewed
- [ ] Data quality, freshness, completeness, identifiers and failure modes documented
- [ ] Synthetic fixtures and deterministic adapter tests pass
- [ ] No production secrets, privileged credentials or service-role keys exposed
- [ ] Owner approves a narrowly scoped proof-of-concept before any live integration

