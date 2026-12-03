import { createClient } from "npm:@supabase/supabase-js@2";
import { parseEthereumFoundationFeed, parseBitcoinCoreAnnouncementsFeed } from "./rss-parser.mjs";
import { parseSolidityKnownBugs } from "./solidity-bugs.mjs";
import { parseSolidityVersionBugIndex } from "./solidity-version-index.mjs";
import { getJson, getText } from "./http-client.mjs";
import { parseFrankfurterRates } from "./frankfurter.mjs";
import { parseBybitSpotTickers, parseOkxSpotTickers } from "./exchange-tickers.mjs";
import { summarizeProviderHealth } from "./provider-health.mjs";
import { parseGitHubRepositorySearch } from "./github-discovery.mjs";
import { parseOfficialFundingProgrammePage, officialFundingSourceSlugs } from "./funding-programmes.mjs";

// The live Supabase schema has not yet been generated into a Database type.
// Keep the admin client boundary explicit until that type-generation step is complete.
type SupabaseAdmin = any;
type Json = Record<string, unknown>;
type Candidate = {
  external_record_id: string;
  record_type: string;
  source_url: string;
  raw_payload: unknown;
  normalized_payload: Json;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function hasServiceRoleClaim(req: Request): boolean {
  // The Supabase Edge gateway verifies the JWT signature (verify_jwt=true).
  // This additional claim check blocks ordinary user JWTs from invoking a
  // function that writes with the service-role key.
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const encoded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=");
    const claims = JSON.parse(atob(padded));
    return claims.role === "service_role";
  } catch {
    return false;
  }
}


function solidityVersionIndexTasks() {
  const endpoint = "https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs_by_version.json";
  return [{
    endpoint,
    recordType: "compiler_version_bug_index",
    map: (data: any) => parseSolidityVersionBugIndex(data, endpoint).map((item) =>
      toCandidate("compiler_version_bug_index", item.external_record_id, item.source_url, item.raw_payload, item.normalized_payload)
    ),
  }];
}

function solidityKnownBugsTasks() {
  const endpoint = "https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs.json";
  return [{
    endpoint,
    recordType: "compiler_vulnerability_reference",
    map: (data: any) => parseSolidityKnownBugs(data, endpoint).map((item) =>
      toCandidate("compiler_vulnerability_reference", item.external_record_id, item.source_url, item.raw_payload, item.normalized_payload)
    ),
  }];
}

function bitcoinCoreAnnouncementTasks() {
  const endpoint = "https://bitcoincore.org/en/announcements.xml";
  return [{
    endpoint,
    recordType: "official_project_announcement",
    map: (xml: string) => parseBitcoinCoreAnnouncementsFeed(xml, endpoint).map((item) =>
      toCandidate("official_project_announcement", item.external_record_id, item.source_url, item.raw_payload, item.normalized_payload)
    ),
  }];
}

function ethereumFoundationFeedTasks() {
  const feeds = [
    { category: "all", endpoint: "https://blog.ethereum.org/en/feed.xml" },
    { category: "protocol", endpoint: "https://blog.ethereum.org/en/protocol/feed.xml" },
    { category: "research-and-development", endpoint: "https://blog.ethereum.org/en/research-and-development/feed.xml" },
    { category: "ecosystem-support-program", endpoint: "https://blog.ethereum.org/en/ecosystem-support-program/feed.xml" },
  ];
  return feeds.map(({ category, endpoint }) => ({
    endpoint,
    recordType: "official_project_announcement",
    map: (xml: string) => parseEthereumFoundationFeed(xml, endpoint, category).map((item) =>
      toCandidate("official_project_announcement", item.external_record_id, item.source_url, item.raw_payload, item.normalized_payload)
    ),
  }));
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function slugify(value: string): string {
  return value.toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
}


const MAX_PROVIDER_CONCURRENCY = 4;
// Bound provider-level fan-out as well as per-provider endpoint fan-out.
// This caps simultaneous upstream work and avoids a single scheduled run
// opening dozens of requests at once (especially against GitHub search). 
const MAX_CONCURRENT_PROVIDERS = 2;

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  }));
  return results;
}

function toCandidate(
  recordType: string,
  externalId: string,
  sourceUrl: string,
  raw: unknown,
  normalized: Json,
): Candidate {
  if (!externalId.trim()) throw new Error(`Missing external ID for ${recordType}`);
  let verifiedSourceUrl: URL;
  try {
    verifiedSourceUrl = new URL(sourceUrl);
  } catch {
    throw new Error(`Invalid evidence URL for ${recordType}`);
  }
  if (verifiedSourceUrl.protocol !== "https:" || verifiedSourceUrl.username || verifiedSourceUrl.password) {
    throw new Error(`Evidence URL must use HTTPS without embedded credentials for ${recordType}`);
  }
  return {
    record_type: recordType,
    external_record_id: externalId.trim().slice(0, 500),
    source_url: verifiedSourceUrl.toString(),
    raw_payload: raw,
    normalized_payload: normalized,
  };
}

function defillamaTasks() {
  return [
    {
      endpoint: "https://api.llama.fi/protocols",
      recordType: "defi_protocol",
      map: (data: any) => {
        if (!Array.isArray(data)) throw new Error("DefiLlama protocols response was not an array");
        return data.flatMap((x: any) => {
          const id = text(x.slug) || text(x.id) || slugify(text(x.name));
          if (!id || !text(x.name)) return [];
          return [toCandidate("defi_protocol", id,
            `https://defillama.com/protocol/${encodeURIComponent(id)}`, x, {
              name: text(x.name), category: text(x.category) || null,
              symbol: text(x.symbol) || null, chains: Array.isArray(x.chains) ? x.chains : [],
              tvl_usd: numberOrNull(x.tvl),
              change_1d: numberOrNull(x.change_1d),
              change_7d: numberOrNull(x.change_7d),
              mcap: numberOrNull(x.mcap),
            })];
        });
      },
    },
    {
      endpoint: "https://api.llama.fi/v2/chains",
      recordType: "defi_chain",
      map: (data: any) => {
        if (!Array.isArray(data)) throw new Error("DefiLlama chains response was not an array");
        return data.flatMap((x: any) => {
          const name = text(x.name);
          if (!name) return [];
          const id = String(x.chainId ?? slugify(name));
          return [toCandidate("defi_chain", id, "https://defillama.com/chains", x, {
            name, chain_id: x.chainId == null ? null : String(x.chainId),
            gecko_id: text(x.gecko_id) || null, token_symbol: text(x.tokenSymbol) || null,
            tvl_usd: Number.isFinite(Number(x.tvl)) ? Number(x.tvl) : null,
          })];
        });
      },
    },
    {
      endpoint: "https://api.llama.fi/overview/dexs",
      recordType: "defi_dex_volume",
      map: (data: any) => {
        const items = Array.isArray(data) ? data : data?.protocols;
        if (!Array.isArray(items)) throw new Error("DefiLlama DEX overview response was not recognised");
        return items.flatMap((x: any) => {
          const name = text(x.name);
          const id = text(x.slug) || text(x.id) || slugify(name);
          if (!id || !name) return [];
          return [toCandidate("defi_dex_volume", id, "https://defillama.com/dexs", x, {
            name, chains: Array.isArray(x.chains) ? x.chains : [],
            volume_24h_usd: numberOrNull(x.total24h ?? x.totalVolume24h),
            volume_7d_usd: numberOrNull(x.total7d ?? x.totalVolume7d),
            change_1d: numberOrNull(x.change_1d),
          })];
        });
      },
    },
    {
      endpoint: "https://api.llama.fi/overview/options",
      recordType: "defi_options_volume",
      map: (data: any) => {
        const items = Array.isArray(data) ? data : data?.protocols;
        if (!Array.isArray(items)) throw new Error("DefiLlama options overview response was not recognised");
        return items.flatMap((x: any) => {
          const name = text(x.name);
          const id = text(x.slug) || text(x.id) || slugify(name);
          if (!id || !name) return [];
          return [toCandidate("defi_options_volume", id, "https://defillama.com/options", x, {
            name, chains: Array.isArray(x.chains) ? x.chains : [],
            volume_24h_usd: numberOrNull(x.total24h ?? x.totalVolume24h),
            volume_7d_usd: numberOrNull(x.total7d ?? x.totalVolume7d),
            change_1d: numberOrNull(x.change_1d),
          })];
        });
      },
    },
    {
      endpoint: "https://api.llama.fi/overview/open-interest",
      recordType: "defi_open_interest",
      map: (data: any) => {
        const items = Array.isArray(data) ? data : data?.protocols;
        if (!Array.isArray(items)) throw new Error("DefiLlama open-interest response was not recognised");
        return items.flatMap((x: any) => {
          const name = text(x.name);
          const id = text(x.slug) || text(x.id) || slugify(name);
          if (!id || !name) return [];
          return [toCandidate("defi_open_interest", id, "https://defillama.com/open-interest", x, {
            name, chains: Array.isArray(x.chains) ? x.chains : [],
            open_interest_usd: numberOrNull(x.openInterest ?? x.open_interest ?? x.totalOpenInterest),
            change_1d: numberOrNull(x.change_1d),
          })];
        });
      },
    },
    {
      endpoint: "https://api.llama.fi/overview/fees",
      recordType: "defi_fees_revenue",
      map: (data: any) => {
        const items = Array.isArray(data) ? data : data?.protocols;
        if (!Array.isArray(items)) throw new Error("DefiLlama fees overview response was not recognised");
        return items.flatMap((x: any) => {
          const name = text(x.name);
          const id = text(x.slug) || text(x.id) || slugify(name);
          if (!id || !name) return [];
          return [toCandidate("defi_fees_revenue", id, "https://defillama.com/fees", x, {
            name, category: text(x.category) || null,
            fees_24h_usd: numberOrNull(x.total24h ?? x.fees_24h),
            revenue_24h_usd: numberOrNull(x.revenue24h ?? x.revenue_24h),
            change_1d: numberOrNull(x.change_1d),
          })];
        });
      },
    },
    {
      endpoint: "https://stablecoins.llama.fi/stablecoins?includePrices=true",
      recordType: "stablecoin",
      map: (data: any) => {
        const items = Array.isArray(data) ? data : data?.peggedAssets;
        if (!Array.isArray(items)) throw new Error("DefiLlama stablecoins response shape was not recognised");
        return items.flatMap((x: any) => {
          const id = String(x.id ?? "");
          const name = text(x.name);
          if (!id || !name) return [];
          return [toCandidate("stablecoin", id, "https://defillama.com/stablecoins", x, {
            name, symbol: text(x.symbol) || null, gecko_id: text(x.gecko_id) || null,
            peg_type: text(x.pegType) || null, peg_mechanism: text(x.pegMechanism) || null,
            circulating_usd: numberOrNull(x.circulating?.peggedUSD),
          })];
        });
      },
    },
  ];
}

function geckoTerminalTasks() {
  const networks = ["eth", "solana", "base", "bsc", "arbitrum", "polygon_pos", "optimism", "avax"];
  // One network per daily run keeps requests comfortably below the public API's
  // approximate 10 requests/minute budget.
  const network = networks[Math.floor(Date.now() / 86_400_000) % networks.length];
  return [{
    endpoint: `https://api.geckoterminal.com/api/v2/networks/${network}/new_pools?page=1`,
    recordType: "geckoterminal_new_pool",
    map: (data: any) => {
      if (!Array.isArray(data?.data)) throw new Error("GeckoTerminal new-pools response was not recognised");
      return data.data.flatMap((item: any) => {
        const a = item?.attributes ?? {};
        const address = text(a.address) || text(item.id).split("_").slice(1).join("_");
        if (!address) return [];
        return [toCandidate("geckoterminal_new_pool", `${network}:${address.toLowerCase()}`,
          `https://www.geckoterminal.com/${network}/pools/${address}`, item, {
            network, pool_address: address, name: text(a.name) || null,
            base_token_price_usd: numberOrNull(a.base_token_price_usd),
            reserve_in_usd: numberOrNull(a.reserve_in_usd),
            volume_24h_usd: numberOrNull(a.volume_usd?.h24),
            pool_created_at: text(a.pool_created_at) || null,
            base_token_address: text(a.base_token_address) || null,
            quote_token_address: text(a.quote_token_address) || null,
          })];
      });
    },
  }];
}

function ethereumChainRegistryTasks() {
  return [{
    endpoint: "https://chainid.network/chains.json",
    recordType: "evm_chain_registry",
    map: (data: any) => {
      if (!Array.isArray(data)) throw new Error("Ethereum chain registry response was not an array");
      return data.flatMap((x: any) => {
        const chainId = numberOrNull(x.chainId);
        const name = text(x.name);
        if (chainId === null || !name) return [];
        const rpc = Array.isArray(x.rpc) ? x.rpc.flatMap((entry: any) => {
          const url = typeof entry === "string" ? entry : text(entry?.url);
          if (!url.startsWith("https://") || /[\$][{]|\{\{|API[_-]?KEY/i.test(url)) return [];
          return [{
            url, tracking: typeof entry === "object" ? text(entry.tracking) || null : null,
            is_default: typeof entry === "object" ? Boolean(entry.isDefault) : false,
          }];
        }) : [];
        const explorers = Array.isArray(x.explorers) ? x.explorers
          .filter((e: any) => typeof e?.url === "string" && e.url.startsWith("https://"))
          .map((e: any) => ({ name: text(e.name) || null, url: e.url, standard: text(e.standard) || null }))
          : [];
        const isTestnet = Boolean(x.testnet);
        const registryStatus = text(x.status) || "unknown";
        const recordType = isTestnet ? "evm_testnet_registry" : "evm_chain_registry";
        return [toCandidate(recordType, String(chainId),
          `https://github.com/ethereum-lists/chains/blob/master/_data/chains/eip155-${chainId}.json`, x, {
            chain_id: chainId, name, ticker: text(x.chain) || null,
            network: text(x.network) || null, short_name: text(x.shortName) || null,
            native_currency: x.nativeCurrency ?? null, testnet: isTestnet,
            lifecycle_state: registryStatus, lifecycle_state_source: "ethereum-lists/chains registry",
            lifecycle_state_note: "Registry status is source metadata, not an independent availability or maintenance check.",
            info_url: text(x.infoURL) || null,
            rpc_endpoints_unverified: rpc, explorers, faucets: Array.isArray(x.faucets) ? x.faucets : [],
            parent: x.parent ?? null, source_license: "MIT", source_license_notice: "ethereum-lists/chains — MIT License; Copyright (c) 2026; see the upstream LICENSE file.",
          })];
      });
    },
  }];
}

function binanceTasks() {
  return [{
    endpoint: "https://data-api.binance.vision/api/v3/ticker/24hr",
    recordType: "binance_spot_ticker",
    map: (data: any) => {
      if (!Array.isArray(data)) throw new Error("Binance 24-hour ticker response was not an array");
      return data.flatMap((x: any) => {
        const symbol = text(x.symbol);
        if (!symbol) return [];
        return [toCandidate("binance_spot_ticker", symbol, `https://www.binance.com/en/trade/${encodeURIComponent(symbol)}`, x, {
          symbol, last_price: numberOrNull(x.lastPrice),
          price_change_percent_24h: numberOrNull(x.priceChangePercent),
          base_volume_24h: numberOrNull(x.volume),
          quote_volume_24h: numberOrNull(x.quoteVolume),
          high_24h: numberOrNull(x.highPrice), low_24h: numberOrNull(x.lowPrice),
          trade_count_24h: numberOrNull(x.count), weighted_average_price: numberOrNull(x.weightedAvgPrice),
        })];
      });
    },
  }];
}

function krakenTasks() {
  return [{
    endpoint: "https://api.kraken.com/0/public/Ticker",
    recordType: "kraken_spot_ticker",
    map: (data: any) => {
      if (Array.isArray(data?.error) && data.error.length) throw new Error(`Kraken API error: ${data.error.join(", ")}`);
      if (!data?.result || typeof data.result !== "object") throw new Error("Kraken ticker response was not recognised");
      return Object.entries(data.result).flatMap(([pair, x]: [string, any]) => {
        if (!pair) return [];
        const arr = (v: unknown) => Array.isArray(v) ? v : [];
        return [toCandidate("kraken_spot_ticker", pair, "https://www.kraken.com/features/api", x, {
          pair, ask: numberOrNull(arr(x.a)[0]), bid: numberOrNull(arr(x.b)[0]),
          last_price: numberOrNull(arr(x.c)[0]), volume_24h: numberOrNull(arr(x.v)[1]),
          vwap_24h: numberOrNull(arr(x.p)[1]), trades_24h: numberOrNull(arr(x.t)[1]),
          low_24h: numberOrNull(arr(x.l)[1]), high_24h: numberOrNull(arr(x.h)[1]),
          open_price: numberOrNull(x.o),
        })];
      });
    },
  }];
}

function frankfurterTasks() {
  const endpoint = "https://api.frankfurter.dev/v2/rates?base=USD&quotes=EUR,GBP,INR,JPY,CHF,CAD,AUD,SGD,AED";
  return [{
    endpoint, recordType: "fiat_fx_reference_rate",
    map: (data: any) => parseFrankfurterRates(data, "https://frankfurter.dev/").map((item) =>
      toCandidate(item.record_type, item.external_record_id, item.source_url, item.raw_payload, item.normalized_payload)
    ),
  }];
}

function bybitSpotTasks() {
  const endpoint = "https://api.bybit.com/v5/market/tickers?category=spot";
  return [{
    endpoint, recordType: "bybit_spot_ticker",
    map: (data: any) => parseBybitSpotTickers(data).map((item) =>
      toCandidate(item.record_type, item.external_record_id, item.source_url, item.raw_payload, item.normalized_payload)
    ),
  }];
}

function okxSpotTasks() {
  const endpoint = "https://www.okx.com/api/v5/market/tickers?instType=SPOT";
  return [{
    endpoint, recordType: "okx_spot_ticker",
    map: (data: any) => parseOkxSpotTickers(data).map((item) =>
      toCandidate(item.record_type, item.external_record_id, item.source_url, item.raw_payload, item.normalized_payload)
    ),
  }];
}

function alternativeMeTasks() {
  return [{
    endpoint: "https://api.alternative.me/fng/?limit=1&format=json",
    recordType: "crypto_fear_greed",
    map: (data: any) => {
      if (!Array.isArray(data?.data) || data.data.length === 0) throw new Error("Alternative.me Fear & Greed response was not recognised");
      return data.data.flatMap((x: any) => {
        const timestamp = text(x.timestamp);
        const value = numberOrNull(x.value);
        if (!timestamp || value === null) return [];
        return [toCandidate("crypto_fear_greed", timestamp, "https://alternative.me/crypto/fear-and-greed-index/", x, {
          value, classification: text(x.value_classification) || null,
          observed_at: new Date(Number(timestamp) * 1000).toISOString(),
          attribution: "Data from alternative.me",
        })];
      });
    },
  }];
}

function mempoolTasks() {
  return [
    {
      endpoint: "https://mempool.space/api/v1/fees/recommended",
      recordType: "bitcoin_fee_estimates",
      map: (data: any) => {
        if (!data || typeof data !== "object") throw new Error("Mempool fee response was not recognised");
        return [toCandidate("bitcoin_fee_estimates", "recommended", "https://mempool.space/fees", data, {
          fastest_fee_sat_vb: numberOrNull(data.fastestFee),
          half_hour_fee_sat_vb: numberOrNull(data.halfHourFee),
          hour_fee_sat_vb: numberOrNull(data.hourFee),
          economy_fee_sat_vb: numberOrNull(data.economyFee),
          minimum_fee_sat_vb: numberOrNull(data.minimumFee),
        })];
      },
    },
    {
      endpoint: "https://mempool.space/api/mempool",
      recordType: "bitcoin_mempool_snapshot",
      map: (data: any) => {
        if (!data || typeof data !== "object") throw new Error("Mempool snapshot response was not recognised");
        return [toCandidate("bitcoin_mempool_snapshot", "current", "https://mempool.space/mempool", data, {
          transaction_count: numberOrNull(data.count),
          virtual_size_bytes: numberOrNull(data.vsize),
          total_fee_sat: numberOrNull(data.total_fee),
        })];
      },
    },
    {
      endpoint: "https://mempool.space/api/blocks/tip/height",
      recordType: "bitcoin_chain_tip",
      map: (data: any) => {
        const height = numberOrNull(data);
        if (height === null) throw new Error("Bitcoin tip height response was not numeric");
        return [toCandidate("bitcoin_chain_tip", "tip", "https://mempool.space/", data, { block_height: height })];
      },
    },
  ];
}

function officialFundingProgrammeTasks() {
  const endpoints: Record<string, string> = {
    "ethereum-foundation-esp": "https://esp.ethereum.foundation/",
    "solana-foundation-grants": "https://solana.org/grants-funding",
    "arbitrum-foundation-grants": "https://arbitrum.foundation/grants",
    "uniswap-foundation-build": "https://www.uniswapfoundation.org/build",
    "uniswap-foundation-grants": "https://www.uniswapfoundation.org/grants",
    "stellar-community-fund": "https://communityfund.stellar.org/awards",
  };
  return officialFundingSourceSlugs().map((slug) => ({
    endpoint: endpoints[slug],
    recordType: "official_funding_programme_candidate",
    responseType: "text" as const,
    map: (html: string) => parseOfficialFundingProgrammePage(html, slug).map((item) =>
      toCandidate("official_funding_programme_candidate", item.external_record_id, item.source_url, item.raw_payload, {
        ...item.normalized_payload,
        name: item.normalized_payload.programme_name,
        candidate_only: true,
        human_review_required: true,
      })
    ),
  }));
}

function githubSecurityAdvisoryTasks() {
  // GitHub's global advisory endpoint is public without authentication.
  // Fetch a bounded recent window: 3 pages x 100 reviewed advisories per ecosystem.
  // This is intentionally capped to control runtime and API load; older records
  // outside this window are not represented by a single ingestion run.
  // These are dependency vulnerability records, not proof of a protocol exploit.
  const pageCaps: Record<string, number> = {
    go: 3, rust: 3, npm: 3, maven: 3, actions: 3, other: 3,
    pip: 2, nuget: 2, composer: 2, rubygems: 2, erlang: 2, pub: 2, swift: 2,
  };
  return Object.entries(pageCaps).flatMap(([ecosystem, pageCount]) =>
    Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => ({
    endpoint: `https://api.github.com/advisories?type=reviewed&ecosystem=${ecosystem}&sort=updated&direction=desc&per_page=100&page=${page}`,
    recordType: "github_security_advisory",
    map: (data: any) => {
      if (!Array.isArray(data)) throw new Error("GitHub global security advisory response was not an array");
      return data.flatMap((advisory: any) => {
        const ghsa = text(advisory.ghsa_id);
        const url = text(advisory.html_url);
        if (!/^GHSA-[a-z0-9-]+$/i.test(ghsa) || !url.startsWith("https://github.com/advisories/")) return [];
        const vulnerabilities = Array.isArray(advisory.vulnerabilities) ? advisory.vulnerabilities : [];
        return [toCandidate("github_security_advisory", ghsa.toUpperCase(), url, advisory, {
          ghsa_id: ghsa.toUpperCase(), cve_id: text(advisory.cve_id) || null,
          summary: text(advisory.summary) || null,
          description: text(advisory.description).slice(0, 12000) || null,
          severity: text(advisory.severity) || null, advisory_type: text(advisory.type) || "reviewed",
          ecosystem, published_at: text(advisory.published_at) || null,
          updated_at: text(advisory.updated_at) || null,
          github_reviewed_at: text(advisory.github_reviewed_at) || null,
          withdrawn_at: text(advisory.withdrawn_at) || null,
          cvss: advisory.cvss && typeof advisory.cvss === "object" ? advisory.cvss : null,
          epss: advisory.epss && typeof advisory.epss === "object" ? advisory.epss : null,
          cwes: Array.isArray(advisory.cwes) ? advisory.cwes.slice(0, 50) : [],
          affected_packages: vulnerabilities.slice(0, 100).map((v: any) => ({
            ecosystem: text(v.package?.ecosystem) || null,
            name: text(v.package?.name) || null,
            vulnerable_version_range: text(v.vulnerable_version_range) || null,
            first_patched_version: text(v.first_patched_version) || null,
          })),
          references: Array.isArray(advisory.references)
            ? advisory.references.filter((url: unknown) => typeof url === "string" && url.startsWith("https://")).slice(0, 50)
            : [],
          evidence_note: "GitHub-reviewed open-source dependency advisory. Analyst must determine whether affected packages are used by a crypto project; this is not a protocol exploit confirmation.",
        })];
      });
    },
  })));
}

function githubTasks() {
  const searches = [
    { query: "topic:defi", recordType: "github_repository" },
    { query: "topic:blockchain", recordType: "github_repository" },
    { query: "topic:zero-knowledge", recordType: "github_repository" },
    { query: "testnet blockchain", recordType: "testnet_discovery_lead" },
    { query: "airdrop crypto", recordType: "airdrop_discovery_lead" },
    { query: "token claim campaign web3", recordType: "airdrop_discovery_lead" },
    { query: "topic:depin", recordType: "github_repository" },
    { query: "topic:real-world-assets", recordType: "github_repository" },
    { query: "blockchain grants", recordType: "grant_discovery_lead" },
    { query: "web3 ecosystem grants", recordType: "grant_discovery_lead" },
    { query: "web3 accelerator", recordType: "accelerator_discovery_lead" },
    { query: "crypto hackathon", recordType: "hackathon_discovery_lead" },
    { query: "web3 launchpad token launch", recordType: "token_launch_discovery_lead" },
  ];
  return searches.map(({ query, recordType }) => ({
    endpoint: `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=updated&order=desc&per_page=30`,
    recordType,
    map: (data: any) => {
      return parseGitHubRepositorySearch(data, query, recordType).map((item: any) =>
        toCandidate(recordType, item.external_record_id, item.source_url, item.raw_payload, item.normalized_payload)
      );
    },
  }));
}

// Curated upstream release feeds provide timestamped development evidence.
// A release is a project-activity lead, never proof of security or legitimacy.
function githubReleaseTasks() {
  const repositories = [
    "ethereum/go-ethereum", "bitcoin/bitcoin", "solana-labs/solana",
    "ethereum-optimism/optimism", "OffchainLabs/nitro", "paradigmxyz/reth",
    "foundry-rs/foundry", "cosmos/gaia",
  ];
  return repositories.map((repository) => ({
    endpoint: `https://api.github.com/repos/${repository}/releases?per_page=10`,
    recordType: "github_release",
    map: (data: any) => {
      if (!Array.isArray(data)) throw new Error(`GitHub releases response was not an array for ${repository}`);
      return data.flatMap((release: any) => {
        const tag = text(release.tag_name);
        const url = text(release.html_url);
        if (!tag || !url || release.draft || release.prerelease) return [];
        const id = `${repository.toLowerCase()}:${tag.toLowerCase()}`;
        return [toCandidate("github_release", id, url, release, {
          repository, tag_name: tag, name: text(release.name) || tag,
          published_at: text(release.published_at) || null,
          target_commitish: text(release.target_commitish) || null,
          author: text(release.author?.login) || null,
          body_excerpt: text(release.body).slice(0, 4000),
          prerelease: Boolean(release.prerelease), draft: Boolean(release.draft),
          evidence_note: "Upstream software release; does not establish audit status, security, token launch or project legitimacy.",
        })];
      });
    },
  }));
}

function dexScreenerTasks() {
  const endpoints = [
    ["https://api.dexscreener.com/token-profiles/latest/v1", "dex_token_profile"],
    ["https://api.dexscreener.com/community-takeovers/latest/v1", "dex_community_takeover"],
    ["https://api.dexscreener.com/token-boosts/latest/v1", "dex_token_boost"],
  ] as const;
  return endpoints.map(([endpoint, recordType]) => ({
    endpoint, recordType,
    map: (data: any) => {
      if (!Array.isArray(data)) throw new Error(`DEX Screener ${recordType} response was not an array`);
      return data.flatMap((x: any) => {
        const chain = text(x.chainId), address = text(x.tokenAddress);
        if (!chain || !address) return [];
        const sourceUrl = text(x.url) || `https://dexscreener.com/${encodeURIComponent(chain)}/${encodeURIComponent(address)}`;
        return [toCandidate(recordType, `${chain}:${address.toLowerCase()}`, sourceUrl, x, {
          chain_id: chain, token_address: address, description: text(x.description) || null,
          amount: Number.isFinite(Number(x.amount)) ? Number(x.amount) : null,
          total_amount: Number.isFinite(Number(x.totalAmount)) ? Number(x.totalAmount) : null,
          claim_date: text(x.claimDate) || null,
          links: Array.isArray(x.links) ? x.links : [],
        })];
      });
    },
  }));
}

async function runProvider(
  supabase: SupabaseAdmin,
  providerId: string,
  providerSlug: string,
  tasks: Array<{ endpoint: string; recordType: string; responseType?: "json" | "text"; map: (data: any) => Candidate[] }>,
  extraHeaders: Record<string, string> = {},
) {
  const startedAt = new Date().toISOString();
  const { data: run, error: runError } = await supabase.from("ingestion_runs")
    .insert({
      provider_id: providerId, run_type: "public_intelligence_discovery",
      status: "running", started_at: startedAt, records_discovered: 0,
      records_processed: 0, records_failed: 0,
      metadata: { provider: providerSlug, pipeline_version: "1.0.0", mode: "candidate_collection" },
    }).select("id").single();
  if (runError || !run) throw new Error(`Could not start ${providerSlug} run: ${runError?.message}`);

  const seenKeys = new Set<string>();
  const taskResults = await mapWithConcurrency(tasks, MAX_PROVIDER_CONCURRENCY, async (task) => {
    let taskDiscovered = 0, taskStored = 0;
    try {
      const payload = task.responseType === "text" || task.recordType === "official_project_announcement"
        ? await getText(task.endpoint, extraHeaders)
        : await getJson(task.endpoint, extraHeaders);
      const candidates = (task.map(payload) as Candidate[]).filter((candidate) => {
        const key = `${candidate.record_type}:${candidate.external_record_id}`;
        if (seenKeys.has(key)) return false;
        seenKeys.add(key);
        return true;
      });
      taskDiscovered = candidates.length;
      const rows = candidates.map((candidate) => ({
        run_id: run.id, provider_id: providerId,
        external_record_id: candidate.external_record_id,
        record_type: candidate.record_type, source_url: candidate.source_url,
        raw_payload: candidate.raw_payload, normalized_payload: candidate.normalized_payload,
        processing_status: "pending", collected_at: new Date().toISOString(),
      }));
      for (let offset = 0; offset < rows.length; offset += 100) {
        const batch = rows.slice(offset, offset + 100);
        const { data, error } = await supabase.from("ingestion_records")
          .upsert(batch, { onConflict: "run_id,provider_id,record_type,external_record_id" })
          .select("id");
        if (error) throw new Error(`Storage failed: ${error.message}`);
        taskStored += data?.length ?? 0;
      }

      if (providerSlug === "alternative-me" && task.recordType === "crypto_fear_greed") {
        const sentimentRows = candidates.flatMap((candidate) => {
          const value = numberOrNull(candidate.normalized_payload.value);
          const observedAt = text(candidate.normalized_payload.observed_at);
          if (value === null || !observedAt) return [];
          return [{
            provider_id: providerId,
            sentiment_index: Math.round(value),
            classification: text(candidate.normalized_payload.classification) || "Unclassified",
            observed_at: observedAt,
            source_url: candidate.source_url,
            attribution: "Data from alternative.me",
            raw_payload: candidate.raw_payload,
            collected_at: new Date().toISOString(),
          }];
        });
        if (sentimentRows.length) {
          const { error: sentimentError } = await supabase.from("market_sentiment_snapshots")
            .upsert(sentimentRows, { onConflict: "provider_id,observed_at" });
          if (sentimentError) throw new Error(`Sentiment snapshot storage failed: ${sentimentError.message}`);
        }
      }
      return { discovered: taskDiscovered, stored: taskStored, error: null as string | null };
    } catch (error) {
      return {
        discovered: taskDiscovered, stored: taskStored,
        error: `${task.recordType}: ${error instanceof Error ? error.message : "unknown error"}`,
      };
    }
  });
  const discovered = taskResults.reduce((sum, result) => sum + result.discovered, 0);
  const stored = taskResults.reduce((sum, result) => sum + result.stored, 0);
  const errors = taskResults.flatMap((result) => result.error ? [result.error] : []);
  const failedTasks = errors.length;
  const completedAt = new Date().toISOString();
  const status = failedTasks === 0 ? "completed" : stored > 0 ? "partial" : "failed";
  const { error: finishError } = await supabase.from("ingestion_runs").update({
    status, completed_at: completedAt, records_discovered: discovered,
    records_processed: stored, records_failed: failedTasks,
    error_details: errors.length ? errors.join(" | ").slice(0, 4000) : null,
    metadata: { provider: providerSlug, pipeline_version: "1.0.0", mode: "candidate_collection", task_errors: errors },
  }).eq("id", run.id);
  if (finishError) throw new Error(`Could not finish ${providerSlug} run: ${finishError.message}`);
  return { provider: providerSlug, run_id: run.id, status, discovered, stored, failed_tasks: failedTasks, errors };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Only POST is supported." }, { status: 405, headers: corsHeaders });
  if (!hasServiceRoleClaim(req)) return Response.json({ error: "Forbidden: service-role scheduler token required." }, { status: 403, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return Response.json({ error: "Server configuration is missing." }, { status: 500, headers: corsHeaders });

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }) as SupabaseAdmin;
  const githubToken = Deno.env.get("GITHUB_TOKEN");
  const results: unknown[] = [];
  const fatalErrors: string[] = [];

  const providers = [
    { slug: "defillama", name: "DefiLlama", provider_type: "DeFi protocol and ecosystem discovery", website_url: "https://defillama.com/", api_documentation_url: "https://api-docs.defillama.com/", access_type: "public_no_key", is_active: true, attribution_required: false, notes: "Public endpoints; validate data rights and endpoint availability before customer-facing redistribution." },
    { slug: "github", name: "GitHub", provider_type: "Public repository and developer discovery", website_url: "https://github.com/", api_documentation_url: "https://docs.github.com/en/rest/search/search", access_type: "public_api", is_active: true, attribution_required: false, notes: "Search results are candidate leads, not proof of a project. Respect search-specific rate limits." },
    { slug: "alternative-me", name: "Alternative.me", provider_type: "Crypto market sentiment", website_url: "https://alternative.me/crypto/fear-and-greed-index/", api_documentation_url: "https://alternative.me/crypto/api/", access_type: "public_no_key_commercial_with_attribution", is_active: true, attribution_required: true, notes: "Commercial use allowed when source attribution is shown next to the data. Attribute as Data from alternative.me." },
    { slug: "bitcoin-core-announcements", name: "Bitcoin Core Announcements", provider_type: "Official security and release announcements", website_url: "https://bitcoincore.org/en/rss/", api_documentation_url: "https://bitcoincore.org/en/announcements.xml", access_type: "public_rss_primary_source_terms_review", is_active: true, attribution_required: true, notes: "Official RSS link for security and release announcements; candidate-only, verify original claims before publication." },
    { slug: "solidity-known-bugs", name: "Solidity Compiler Known Bugs", provider_type: "Official smart-contract compiler vulnerability reference", website_url: "https://docs.soliditylang.org/en/develop/bugs.html", api_documentation_url: "https://github.com/argotorg/solidity/blob/develop/docs/bugs.json", access_type: "public_github_source_primary_security_reference", is_active: true, attribution_required: true, notes: "Official compiler-team known-bugs catalogue; match compiler versions and trigger conditions before assigning contract risk. Not a deployed-contract scanner." },
    { slug: "ethereum-foundation-blog", name: "Ethereum Foundation Blog", provider_type: "Official protocol research and ecosystem announcements", website_url: "https://blog.ethereum.org/", api_documentation_url: "https://blog.ethereum.org/en/feed.xml", access_type: "public_rss_primary_source_terms_review", is_active: true, attribution_required: true, notes: "Official RSS feed. Candidate announcements only; review source terms, classify each event and verify material claims before publication." },
    { slug: "official-funding-programmes", name: "Official Funding Programme Pages", provider_type: "Official ecosystem funding programme discovery", website_url: "https://esp.ethereum.foundation/", api_documentation_url: "https://github.com/VPWriter50/nexora/blob/build/nexora-production-foundation/supabase/functions/ingest-public-intelligence/funding-programmes.mjs", access_type: "official_primary_source_terms_review_required", is_active: false, attribution_required: true, notes: "Six fixed official programme landing pages. Disabled by default; enable only after source-specific terms, robots, caching and display rights are reviewed. Metadata-only candidates remain private and unverified." },
    { slug: "ethereum-chain-registry", name: "Ethereum Chain Registry", provider_type: "EVM chain metadata and RPC/explorer directory", website_url: "https://chainid.network/", api_documentation_url: "https://github.com/ethereum-lists/chains", access_type: "public_static_mit", is_active: true, attribution_required: true, notes: "Open chain metadata registry under MIT licence. Preserve licence notice. RPC endpoints are stored as unverified references and must not be auto-trusted." },
    { slug: "frankfurter-fx", name: "Frankfurter", provider_type: "Daily fiat FX reference rates", website_url: "https://frankfurter.dev/", api_documentation_url: "https://frankfurter.dev/v2/", access_type: "public_no_key_reference_rates_terms_review", is_active: false, attribution_required: true, notes: "Daily reference rates from central banks and official sources; not executable quotes. Enable only after intended commercial display and attribution terms are reviewed." },
    { slug: "bybit-public", name: "Bybit Public Market Data", provider_type: "Centralized exchange spot market data", website_url: "https://www.bybit.com/", api_documentation_url: "https://bybit-exchange.github.io/docs/v5/market/tickers", access_type: "public_no_key_terms_review", is_active: false, attribution_required: true, notes: "Public spot ticker endpoint; enable only after applicable market-data terms and customer display rights are reviewed." },
    { slug: "okx-public", name: "OKX Public Market Data", provider_type: "Centralized exchange spot market data", website_url: "https://www.okx.com/", api_documentation_url: "https://www.okx.com/docs-v5/en/#rest-api-market-data-get-tickers", access_type: "public_no_key_terms_review", is_active: false, attribution_required: true, notes: "Public spot ticker endpoint; enable only after applicable market-data terms and customer display rights are reviewed." },
  ];
  if (Deno.env.get("ENABLE_DEXSCREENER_DISCOVERY") === "true") {
    providers.push({ slug: "dexscreener", name: "DEX Screener", provider_type: "DEX token and community discovery", website_url: "https://dexscreener.com/", api_documentation_url: "https://docs.dexscreener.com/api/reference", access_type: "public_api_terms_review", is_active: true, attribution_required: true, notes: "Enable only after terms and redistribution rights are reviewed." });
  }
  if (Deno.env.get("ENABLE_GECKOTERMINAL_DISCOVERY") === "true") {
    providers.push({ slug: "geckoterminal", name: "GeckoTerminal", provider_type: "On-chain DEX pool discovery", website_url: "https://www.geckoterminal.com/", api_documentation_url: "https://api.geckoterminal.com/docs/index.html", access_type: "public_beta_terms_review", is_active: true, attribution_required: true, notes: "One network per run; enable only after beta terms and redistribution rights are reviewed." });
  }
  if (Deno.env.get("ENABLE_MEMPOOL_DISCOVERY") === "true") {
    providers.push({ slug: "mempool-space", name: "Mempool.space", provider_type: "Bitcoin chain and fee intelligence", website_url: "https://mempool.space/", api_documentation_url: "https://mempool.space/docs/api", access_type: "public_api_terms_review", is_active: true, attribution_required: true, notes: "Enable only after service usage and attribution terms are reviewed." });
  }
  if (Deno.env.get("ENABLE_BINANCE_MARKET_DISCOVERY") === "true") {
    providers.push({ slug: "binance-public", name: "Binance Public Market Data", provider_type: "Centralized exchange spot market data", website_url: "https://www.binance.com/", api_documentation_url: "https://developers.binance.com/en/docs/products/spot/rest-api", access_type: "public_no_key_terms_review", is_active: true, attribution_required: true, notes: "Market-data-only host; enable only after applicable market-data terms and display rights are reviewed." });
  }
  if (Deno.env.get("ENABLE_KRAKEN_MARKET_DISCOVERY") === "true") {
    providers.push({ slug: "kraken-public", name: "Kraken Public Market Data", provider_type: "Centralized exchange spot market data", website_url: "https://www.kraken.com/", api_documentation_url: "https://docs.kraken.com/api/docs/rest-api/get-ticker-information", access_type: "public_no_key_terms_review", is_active: true, attribution_required: true, notes: "Public ticker endpoint; enable only after applicable market-data terms and display rights are reviewed." });
  }

  try {
    const { error: providerUpsertError } = await supabase.from("data_providers")
      .upsert(providers, { onConflict: "slug", ignoreDuplicates: true });
    if (providerUpsertError) throw new Error(`Provider registry upsert failed: ${providerUpsertError.message}`);
    const { data: registered, error } = await supabase.from("data_providers")
      .select("id,slug,is_active").in("slug", providers.map((p) => p.slug));
    if (error) throw new Error(`Provider registry lookup failed: ${error.message}`);
    const providerIdFor = (slug: string): string => {
      const row = (registered ?? []).find((p: any) => p.slug === slug);
      return typeof row?.id === "string" ? row.id : "";
    };
    const providerIsActive = (slug: string): boolean => {
      const row = (registered ?? []).find((p: any) => p.slug === slug);
      return row?.is_active === true;
    };

    const jobs: Array<{
      slug: string;
      tasks: Array<{ endpoint: string; recordType: string; responseType?: "json" | "text"; map: (data: any) => Candidate[] }>;
      headers?: Record<string, string>;
      activate?: boolean;
      requiresActiveProvider?: boolean;
    }> = [
      { slug: "defillama", tasks: defillamaTasks() },
      { slug: "ethereum-chain-registry", tasks: ethereumChainRegistryTasks() },
      { slug: "alternative-me", tasks: alternativeMeTasks() },
      { slug: "ethereum-foundation-blog", tasks: ethereumFoundationFeedTasks() },
      ...(Deno.env.get("ENABLE_OFFICIAL_FUNDING_DISCOVERY") === "true" && Deno.env.get("FUNDING_SOURCE_TERMS_REVIEWED") === "true"
        ? [{ slug: "official-funding-programmes", tasks: officialFundingProgrammeTasks(), requiresActiveProvider: true }]
        : []),
      { slug: "bitcoin-core-announcements", tasks: bitcoinCoreAnnouncementTasks() },
      { slug: "solidity-known-bugs", tasks: [...solidityKnownBugsTasks(), ...solidityVersionIndexTasks()] },
      { slug: "github", tasks: [...githubTasks(), ...githubReleaseTasks(), ...githubSecurityAdvisoryTasks()], headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2026-03-10", ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {}) } },
      ...(Deno.env.get("ENABLE_FRANKFURTER_FX_DISCOVERY") === "true" ? [{ slug: "frankfurter-fx", tasks: frankfurterTasks(), activate: true }] : []),
      ...(Deno.env.get("ENABLE_BYBIT_MARKET_DISCOVERY") === "true" ? [{ slug: "bybit-public", tasks: bybitSpotTasks(), activate: true }] : []),
      ...(Deno.env.get("ENABLE_OKX_MARKET_DISCOVERY") === "true" ? [{ slug: "okx-public", tasks: okxSpotTasks(), activate: true }] : []),
    ];
    if (Deno.env.get("ENABLE_DEXSCREENER_DISCOVERY") === "true") jobs.push({ slug: "dexscreener", tasks: dexScreenerTasks(), activate: true });
    if (Deno.env.get("ENABLE_GECKOTERMINAL_DISCOVERY") === "true") jobs.push({ slug: "geckoterminal", tasks: geckoTerminalTasks(), activate: true });
    if (Deno.env.get("ENABLE_MEMPOOL_DISCOVERY") === "true") jobs.push({ slug: "mempool-space", tasks: mempoolTasks(), activate: true });
    if (Deno.env.get("ENABLE_BINANCE_MARKET_DISCOVERY") === "true") jobs.push({ slug: "binance-public", tasks: binanceTasks(), activate: true });
    if (Deno.env.get("ENABLE_KRAKEN_MARKET_DISCOVERY") === "true") jobs.push({ slug: "kraken-public", tasks: krakenTasks(), activate: true });

    // Providers and their independent endpoints run concurrently with bounded
    // fetch timeouts so one slow source does not consume the whole Edge budget.
    const outcomes = await mapWithConcurrency(jobs, MAX_CONCURRENT_PROVIDERS, async (job) => {
      const id = providerIdFor(job.slug);
      if (!id) return { result: null, error: `${job.slug}: provider is not registered.` };
      if (job.requiresActiveProvider && !providerIsActive(job.slug)) {
        return { result: null, error: `${job.slug}: provider is inactive; activate it only after source-specific terms, robots, caching and display-rights review.` };
      }
      if (job.activate) {
        const { error } = await supabase.from("data_providers").update({ is_active: true }).eq("slug", job.slug);
        if (error) return { result: null, error: `${job.slug}: could not activate provider: ${error.message}` };
      }
      try {
        const result = await runProvider(supabase, id, job.slug, job.tasks, job.headers ?? {});
        return { result, error: null as string | null };
      } catch (error) {
        return { result: null, error: `${job.slug}: ${error instanceof Error ? error.message : "unknown error"}` };
      }
    });
    for (const outcome of outcomes) {
      if (outcome.result) results.push(outcome.result);
      if (outcome.error) fatalErrors.push(outcome.error);
    }

    const successCount = results.filter((x: any) => x.status === "completed").length;
    const providerIds = (registered ?? []).map((provider: any) => provider.id).filter((id: unknown) => typeof id === "string");
    let providerHealth: unknown = { available: false, reason: "Provider health history could not be loaded." };
    if (providerIds.length) {
      const { data: healthRuns, error: healthError } = await supabase.from("ingestion_runs")
        .select("provider_id,status,started_at,completed_at,records_discovered,records_processed,records_failed,error_details")
        .in("provider_id", providerIds)
        .order("started_at", { ascending: false })
        .limit(250);
      if (!healthError && Array.isArray(healthRuns)) {
        providerHealth = {
          available: true,
          providers: summarizeProviderHealth(registered ?? [], healthRuns, Date.now(), {
            "frankfurter-fx": 36,
          }),
          generated_at: new Date().toISOString(),
          history_limit: 250,
        };
      } else {
        providerHealth = { available: false, reason: "Provider health history query failed." };
      }
    }

    const partialCount = results.filter((x: any) => x.status === "partial").length;
    return Response.json({
      success: fatalErrors.length === 0 && partialCount === 0 && successCount === results.length,
      mode: "candidate_collection_only",
      providers: results, provider_health: providerHealth, errors: fatalErrors,
      note: "Collected records remain pending in ingestion_records. No projects, tokens, opportunities or public claims are auto-published.",
      completed_at: new Date().toISOString(),
    }, { status: fatalErrors.length ? 207 : 200, headers: corsHeaders });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unknown ingestion error" }, { status: 500, headers: corsHeaders });
  }
});
