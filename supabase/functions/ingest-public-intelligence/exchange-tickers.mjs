function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function toRows(list, venue, recordType, sourceUrl, mapRow) {
  if (!Array.isArray(list)) throw new Error(`${venue} ticker response list was not an array`);
  const seen = new Set();
  return list.flatMap((row) => {
    const symbol = typeof row?.symbol === "string" ? row.symbol.trim() : "";
    const id = symbol.toUpperCase();
    if (!id || seen.has(id)) return [];
    seen.add(id);
    return [{
      external_record_id: id,
      record_type: recordType,
      source_url: sourceUrl,
      raw_payload: row,
      normalized_payload: { venue, market_type: "spot", symbol: id, ...mapRow(row) },
    }];
  });
}

export function parseBybitSpotTickers(payload) {
  if (Number(payload?.retCode) !== 0) throw new Error("Bybit ticker API returned a non-zero retCode");
  const list = payload?.result?.list;
  return toRows(list, "Bybit", "bybit_spot_ticker", "https://bybit-exchange.github.io/docs/v5/market/tickers", (row) => ({
    last_price: num(row.lastPrice), bid_price: num(row.bid1Price), ask_price: num(row.ask1Price),
    price_change_24h_fraction: num(row.price24hPcnt), high_24h: num(row.highPrice24h),
    low_24h: num(row.lowPrice24h), base_volume_24h: num(row.volume24h),
    quote_volume_24h: num(row.turnover24h), provider_timestamp_ms: num(payload.time),
  }));
}

export function parseOkxSpotTickers(payload) {
  if (String(payload?.code) !== "0") throw new Error("OKX ticker API returned a non-zero code");
  const list = Array.isArray(payload?.data) ? payload.data.map((row) => ({ ...row, symbol: row?.instId })) : null;
  return toRows(list, "OKX", "okx_spot_ticker", "https://www.okx.com/docs-v5/en/#rest-api-market-data-get-tickers", (row) => ({
    instrument_id: row.symbol, last_price: num(row.last), bid_price: num(row.bidPx),
    ask_price: num(row.askPx), open_24h: num(row.open24h), high_24h: num(row.high24h),
    low_24h: num(row.low24h), base_volume_24h: num(row.vol24h),
    quote_volume_24h: num(row.volCcy24h), provider_timestamp_ms: num(row.ts),
  }));
}
