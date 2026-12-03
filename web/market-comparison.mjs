// Comparisons are emitted only for the same quote asset; quote conversion is deliberately out of scope.
const QUOTE_ASSETS = [
  "USDT","USDC","FDUSD","TUSD","USDP","DAI","BUSD","USD","EUR","GBP","BTC","ETH","BNB","SOL","TRY","JPY","AUD","BRL"
];
const SYMBOL_ALIASES = { XBT:"BTC", XDG:"DOGE" };

function positiveNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function splitInstrument(value, venue) {
  let instrument = String(value ?? "").trim().toUpperCase().replace(/[\s/_-]/g, "");
  if (!instrument) return null;
  if (venue === "Kraken") {
    instrument = instrument.replace(/^XXBT/, "BTC").replace(/^XBT/, "BTC")
      .replace(/^XETH/, "ETH").replace(/^ETHX/, "ETH")
      .replace(/^XXDG/, "DOGE").replace(/^XDG/, "DOGE")
      .replace(/Z(USD|EUR|GBP|CAD|JPY|AUD)$/, "$1");
  }
  for (const quote of QUOTE_ASSETS) {
    if (!instrument.endsWith(quote)) continue;
    let base = instrument.slice(0, -quote.length);
    let quoteAsset = quote;
    if (venue === "Kraken" && quoteAsset.length === 4 && quoteAsset.startsWith("Z")) quoteAsset = quoteAsset.slice(1);
    if (venue === "Kraken" && base.startsWith("Z") && base.length > 1) base = base.slice(1);
    if (venue === "Kraken" && base.startsWith("X") && base.length > 1 && !["XRP"].includes(base)) base = base.slice(1);
    if (!base || base === quoteAsset) continue;
    return { base: SYMBOL_ALIASES[base] || base, quote: quoteAsset };
  }
  return null;
}

function venueForRecord(record) {
  const type = String(record?.record_type || "");
  if (type === "binance_spot_ticker") return "Binance";
  if (type === "kraken_spot_ticker") return "Kraken";
  if (type === "bybit_spot_ticker") return "Bybit";
  if (type === "okx_spot_ticker") return "OKX";
  return null;
}

function instrumentForRecord(record, payload, venue) {
  return venue === "Kraken" ? payload.pair || record.external_record_id
    : venue === "OKX" ? payload.instrument_id || payload.symbol || record.external_record_id
    : payload.symbol || record.external_record_id;
}

export function buildCrossExchangeComparisons(tokens, observations, options = {}) {
  if (!Array.isArray(tokens) || !Array.isArray(observations)) {
    throw new Error("Cross-exchange comparison requires token and observation arrays");
  }
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const maxAgeMs = Number.isFinite(options.maxAgeMs) ? options.maxAgeMs : 15 * 60 * 1000;
  const futureToleranceMs = 5 * 60 * 1000;
  const symbolGroups = new Map();
  for (const token of tokens) {
    const symbol = String(token?.symbol || "").trim().toUpperCase();
    const canonicalId = String(token?.coingecko_id || "").trim();
    if (!symbol || !canonicalId) continue;
    if (!symbolGroups.has(symbol)) symbolGroups.set(symbol, []);
    symbolGroups.get(symbol).push(token);
  }
  const uniqueAssets = new Map();
  for (const [symbol, group] of symbolGroups) {
    const ids = new Set(group.map(token => String(token.coingecko_id)));
    if (ids.size === 1) uniqueAssets.set(symbol, group[0]);
  }
  const latest = new Map();
  for (const record of observations) {
    const venue = venueForRecord(record);
    if (!venue) continue;
    const payload = record?.normalized_payload && typeof record.normalized_payload === "object"
      ? record.normalized_payload : {};
    const instrument = splitInstrument(instrumentForRecord(record, payload, venue), venue);
    if (!instrument) continue;
    const token = uniqueAssets.get(instrument.base);
    if (!token) continue;
    const price = positiveNumber(payload.last_price ?? payload.lastPrice ?? payload.last);
    if (price === null) continue;
    const collectedAt = Date.parse(record.collected_at || record.created_at || "");
    if (!Number.isFinite(collectedAt) || collectedAt > now + futureToleranceMs || now - collectedAt > maxAgeMs) continue;
    const key = [token.coingecko_id, instrument.quote, venue].join(":");
    const existing = latest.get(key);
    if (!existing || collectedAt > existing.collectedAt) {
      latest.set(key, {
        asset_id: token.coingecko_id,
        name: token.name,
        symbol: String(token.symbol).toUpperCase(),
        quote: instrument.quote,
        venue,
        price,
        collectedAt,
        sourceUrl: record.source_url || null,
        volume: positiveNumber(payload.quote_volume_24h ?? payload.quote_volume_24h_usd ?? payload.quote_volume ?? payload.turnover24h),
      });
    }
  }
  const groups = new Map();
  for (const row of latest.values()) {
    const key = row.asset_id + ":" + row.quote;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const maxComparisonSkewMs = Number.isFinite(options.maxComparisonSkewMs)
    ? Math.max(0, options.maxComparisonSkewMs) : 2 * 60 * 1000;
  return [...groups.values()].map(rows => {
    const newestObservationAt = Math.max(...rows.map(row => row.collectedAt));
    return rows.filter(row => newestObservationAt - row.collectedAt <= maxComparisonSkewMs);
  }).filter(rows => new Set(rows.map(row => row.venue)).size >= 2)
    .map(rows => {
      rows.sort((a,b) => a.price-b.price);
      const prices = rows.map(row => row.price);
      const median = prices.length % 2
        ? prices[(prices.length-1)/2]
        : (prices[prices.length/2-1]+prices[prices.length/2])/2;
      const low = rows[0], high = rows[rows.length-1];
      const spreadPercent = median > 0 ? ((high.price-low.price)/median)*100 : null;
      return {
        asset_id: rows[0].asset_id, name: rows[0].name, symbol: rows[0].symbol,
        quote: rows[0].quote, venue_count: rows.length, median_price: median,
        observation_skew_seconds: Math.round((Math.max(...rows.map(row => row.collectedAt)) - Math.min(...rows.map(row => row.collectedAt))) / 1000),
        low_venue: low.venue, low_price: low.price, high_venue: high.venue,
        high_price: high.price, spread_percent: spreadPercent,
        observations: rows.map(row => ({
          venue: row.venue, price: row.price,
          age_seconds: Math.max(0, Math.round((now-row.collectedAt)/1000)),
          source_url: row.sourceUrl,
        })),
        interpretation: "Indicative spot ticker comparison only; not executable arbitrage. Venue fees, liquidity, transfer costs, quote-asset basis, latency and market depth are not included.",
      };
    }).sort((a,b) => b.spread_percent-a.spread_percent);
}
