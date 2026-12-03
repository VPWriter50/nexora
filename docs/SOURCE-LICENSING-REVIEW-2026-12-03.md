# NEXORA source licensing and redistribution review — 3 December 2026

## Scope and decision rule

This is a public-document screening record, not legal advice, a signed licence, or approval to republish third-party datasets. It distinguishes (a) public endpoint access, (b) commercial product use, (c) public display, and (d) onward redistribution/download/API resale. These are separate permissions.

**Default release rule:** keep a provider disabled or use it only for internal, non-redistributed research until the exact plan, endpoint, fields, cache duration, attribution, user access and onward-use rights are documented and approved. A free/no-key endpoint is not, by itself, a commercial redistribution licence.

## Findings from official or primary sources

| Provider/source | Publicly documented finding | NEXORA disposition |
|---|---|---|
| DefiLlama | The current Terms of Use describe a revocable licence for personal, non-commercial use and prohibit republishing, resale, competitive use and commercial scraping without prior written consent. The public API being keyless does not override those terms. [Terms](https://defillama.com/terms) | **Hold public/commercial use.** Obtain written permission or a licence covering NEXORA's actual commercial display, caching and redistribution model. Do not infer that free API access grants customer-facing rights. |
| CoinGecko | The Demo/free API does not include commercial rights. Paid self-serve plans include specified commercial product display with attribution, but not data/API redistribution or syndication; custom rights are separately negotiated. [API terms](https://www.coingecko.com/en/api_terms) · [licence comparison updated 23 Nov 2026](https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses) | **Free tier: no commercial launch.** For a paid product, obtain the appropriate paid plan and verify the scope. If users can download, query, reuse or onward-share source values, secure an explicit redistribution licence. |
| Alternative.me Fear & Greed | Commercial use is expressly allowed if the source is prominently acknowledged next to the displayed data; the rule applies to the index data generally. [Official API page](https://alternative.me/crypto/fear-and-greed-index/) | **Conditional display allowed by stated terms**, subject to exact attribution adjacent to each display and no confusing imitation of Alternative.me. Keep attribution in UI and cached data provenance. |
| Ethereum Foundation websites/blog | The Foundation's website terms say non-code content is CC BY 4.0 unless otherwise marked, while code is MIT unless otherwise marked. [Terms](https://ethereum.org/terms-of-use/) | **Conditional reuse.** Preserve attribution, link, licence notice and indicate modifications; check each individual asset/page for a different notice. Do not assume third-party embedded material is covered. |
| Ethereum Chain Registry | The repository is an open-source chain metadata project; the official repository contains a LICENSE file. [Repository](https://github.com/ethereum-lists/chains) | **Verify and retain repository LICENSE in the ingestion record before production reuse.** Preserve copyright/licence notices. Do not treat listed RPC endpoints, icons or linked explorer content as covered by the repository's code licence. |
| GitHub REST API / public repositories | GitHub API use is subject to GitHub Terms and API Terms; API use can be suspended for abusive/excessive requests. Public repository content is not automatically relicensed for arbitrary reuse merely because it is publicly visible. [GitHub Terms](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) | **Metadata-only candidate discovery.** Respect rate limits and API terms; do not republish repository contents, personal data, issue bodies or release text as a dataset without checking the repository's own licence and content rights. |
| DEX Screener | API terms permit commercial use subject to restrictions, but prohibit using the API to build, enhance or market a product whose primary purpose competes directly with DEX Screener, and restrict making API services/data available to third parties. [API terms](https://docs.dexscreener.com/api/api-terms-and-conditions) | **Hold.** NEXORA is a crypto market/intelligence product, so the competitive-purpose clause is a material unresolved risk. Obtain written permission before enabling or displaying derived DEX Screener feeds. |
| GeckoTerminal | Website terms protect its content and services and defer API use to separate API terms. The free beta API is currently documented as 30 calls/minute, but the rate limit is not a data licence. [Website terms](https://www.geckoterminal.com/terms-conditions) · [API availability/rate information](https://support.coingecko.com/articles/6867086195-does-geckoterminal-have-an-api) | **Hold pending API-specific terms review and written clarification** of commercial display, caching and redistribution. Do not rely on rate-limit documentation as permission. |
| Kraken | Kraken API documentation states that prior permission is required for certain uses, including non-personal commercial use of publicly accessible market data, and gives marketdata@kraken.com for requests. [API documentation](https://docs-legacy.kraken.com/api/docs/guides/global-intro/) | **Hold commercial/public display** until written permission is obtained for NEXORA's use case. |
| Mempool.space | API documentation states that rate limits apply and repeated overuse may lead to access bans; it points higher-volume users to enterprise sponsorship. [REST API docs](https://mempool.space/docs/api/rest) | **Rate-limit/availability review only; rights unresolved.** Do not assume public API documentation grants commercial redistribution or a service-level guarantee. |
| Bitcoin Core RSS | The official RSS page exposes security/release feeds. The page establishes feed availability, not a general licence to republish full announcement text or assets. [RSS feeds](https://bitcoincore.org/en/rss/) | **Link-and-brief-factual-metadata approach only** until content reuse rights are confirmed. Preserve title, date, source URL and a short factual summary; do not mirror full text or artwork. |
| Binance Spot | No authoritative, sufficiently specific permission for NEXORA's intended commercial public display/redistribution was established in this screening. | **Remain disabled.** Obtain and archive the current applicable API terms and written confirmation if needed. |
| CoinPaprika | Existing catalogue review identifies the free tier as personal-use only. The current applicable terms and plan-specific commercial scope were not independently revalidated in this pass. | **No commercial use on free tier.** Require current official plan terms or a written commercial licence before considering activation. |
| Sourcify | Existing project documentation records fair-use expectations for single-contract lookups, no crawling/bulk loops, request only needed fields, cache/reuse, descriptive User-Agent and honour Retry-After. | **Single-contract, analyst-initiated use only** under documented fair-use constraints; obtain current API terms before customer-facing or bulk use. |

## Implementation controls required before any provider activation

1. Record the exact legal entity/account holder, API plan, endpoint family, fields, rate limit and applicable terms version/date.
2. Record explicit permissions separately for internal analysis, customer-facing display, caching/retention, derived metrics, downloadable exports, API access, redistribution and resale.
3. Store source URL, retrieval timestamp, attribution text/link, licence/terms URL, reviewer, decision and review expiry alongside each provider record.
4. Keep provider flags off by default unless the provider-specific rights decision is approved. A staff checkbox or a successful HTTP response is not a licence.
5. Keep third-party logos, token images, article text and repository content out of redistributed datasets unless their individual rights are covered.
6. Re-review terms at least quarterly and whenever a provider changes plan, API, endpoint, terms or product use.
7. Before launch, ask counsel to review the combined data model, database rights, copyright, contract restrictions and the jurisdictions where NEXORA will operate.

## Current release decision

- No provider rights approval is granted by this document.
- DefiLlama and CoinGecko free-tier commercial use are **not cleared**.
- DEX Screener and Kraken are **explicitly held** pending permission.
- Alternative.me and Ethereum Foundation content have documented conditional attribution/licence pathways, but individual records still need source/asset-level checks.
- Other sources remain conditional or unresolved as listed above.
- No API flags were enabled, no source was newly activated, and no production settings or database records were changed.

## Source references

All links above were checked on 3 December 2026. Terms can change; preserve a dated copy or hash of the exact terms applicable when a provider is approved.
