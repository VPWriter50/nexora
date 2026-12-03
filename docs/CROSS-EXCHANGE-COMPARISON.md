# NEXORA cross-exchange comparison — implementation notes

Updated: 2026-12-03

## What was added

- `web/market-comparison.mjs` provides a pure normalizer and comparison builder for stored Binance, Kraken, Bybit and OKX spot ticker observations.
- `web/provider-review.html` includes a staff-only, read-only comparison panel beside provider operations health.
- The panel reads the canonical token registry and recent stored `ingestion_records`; it does not call exchange APIs from a visitor's browser.
- `tests/smoke-check.mjs` covers ambiguous symbols, same-quote matching, stale observations, Kraken legacy pair notation, and the staff dashboard integration.

## Asset identity rules

1. The canonical identity is the existing CoinGecko asset ID in `public.tokens.coingecko_id`.
2. An exchange instrument is mapped to a token only when the token registry contains exactly one distinct CoinGecko ID for that normalized base symbol.
3. Duplicate symbols across different assets are deliberately excluded. The system does not guess by name, logo, market cap or ticker similarity.
4. XBT is normalized to BTC and XDG to DOGE for venue symbol compatibility.
5. Quote assets must match exactly. USDT, USDC and USD are separate quote markets; no implicit stablecoin/USD conversion is performed.
6. Only positive finite prices are accepted.
7. Observations older than 15 minutes or more than five minutes in the future are excluded.
8. For duplicate venue/asset/quote records, only the latest eligible observation is retained.
9. A comparison requires at least two distinct venues and uses the median of venue prices as its reference for the displayed high/low spread.

## Supported record formats

| Venue | Stored record type | Instrument field |
| --- | --- | --- |
| Binance | `binance_spot_ticker` | `symbol` |
| Kraken | `kraken_spot_ticker` | `pair` |
| Bybit | `bybit_spot_ticker` | `symbol` |
| OKX | `okx_spot_ticker` | `instrument_id` / `symbol` |

Kraken's legacy XBT/ETH/DOGE and Z-prefixed fiat pair notation is normalized conservatively.

## Interpretation

The panel is an indicative spot-ticker cross-check, not an arbitrage engine or executable quote. It does not account for order-book depth, bid/ask execution, fees, slippage, transfer/withdrawal costs, settlement times, venue access restrictions, quote-asset depegs, latency, or market impact. It must not be used as a trading recommendation.

## Provider activation and licensing

Binance, Kraken, Bybit and OKX adapters remain feature-gated and disabled by default. No new exchange API was activated by this work. Customer-facing market-data display and redistribution remain blocked pending a provider-specific review of terms, attribution, caching and intended use. A staff comparison panel does not itself establish a licence.

## Access and data boundaries

The comparison panel lives inside the existing staff-authenticated Provider Intelligence workspace. It relies on the existing `admin`, `analyst`, and `reviewer` access policy for `tokens` and `ingestion_records`. It uses read-only queries and does not modify source observations, tokens, providers, or ingestion runs. If the proposed staff access migration has not been applied in an environment, the panel should show a query error rather than weakening access controls.

## Release boundary

This is a branch-only implementation. It has not been deployed, and no production SQL, provider activation flags, API secrets, scheduled jobs, or public market-data displays have been changed. The CI SQL migration rehearsal uses a disposable PostgreSQL fixture; it is not a restored production backup.


## Timestamp alignment safeguard

A comparison uses a default maximum inter-venue observation skew of two minutes. Observations may be individually fresh (within the 15-minute freshness window) yet still be too far apart to support a meaningful side-by-side spread. The comparison anchors on the newest observation and excludes older venue rows outside the skew window; at least two venues must remain. Each result reports its actual observation skew in seconds. The threshold is configurable for controlled analysis, but a wider threshold does not make the spread executable or account for latency, depth, fees or quote basis.
