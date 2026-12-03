const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

function validDate(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Normalize Frankfurter v2 reference-rate rows.
 * These are published reference rates, not executable exchange quotes.
 */
export function parseFrankfurterRates(rows, sourceUrl = "https://frankfurter.dev/") {
  if (!Array.isArray(rows)) throw new Error("Frankfurter rates response was not an array");
  const seen = new Set();
  return rows.flatMap((row) => {
    const date = typeof row?.date === "string" ? row.date : "";
    const base = typeof row?.base === "string" ? row.base.toUpperCase() : "";
    const quote = typeof row?.quote === "string" ? row.quote.toUpperCase() : "";
    const rate = typeof row?.rate === "number" ? row.rate : Number(row?.rate);
    if (!validDate(date) || !CURRENCY.test(base) || !CURRENCY.test(quote) ||
        base === quote || !Number.isFinite(rate) || rate <= 0) return [];
    const id = `${date}:${base}:${quote}`;
    if (seen.has(id)) return [];
    seen.add(id);
    return [{
      external_record_id: id,
      record_type: "fiat_fx_reference_rate",
      source_url: sourceUrl,
      raw_payload: row,
      normalized_payload: {
        date, base_currency: base, quote_currency: quote, rate,
        rate_type: "daily_reference_rate",
        executable_quote: false,
        attribution: "Frankfurter API; reference rates sourced from central banks and official providers",
      },
    }];
  });
}
