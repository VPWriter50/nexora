# TradingView Crypto Widgets — Integration and Rights Review

Date: 2026-12-05  
Branch: `design/a-to-z-intelligence-ux`  
Status: **Removed from the current feature-branch Markets page. No TradingView widget is currently embedded or loaded by NEXORA. Reconsider only after written permission.**

## Historical prototype (removed from current feature-branch UI)

An earlier feature-branch iteration contained three official TradingView Web Component widgets:

1. **Crypto Coins Screener** — overview columns for crypto-coin discovery.
2. **Crypto Coins Heatmap** — market-cap sizing and 24-hour performance colouring.
3. **Advanced Chart** — defaults to Binance BTC/USDT on the daily interval; symbol and interval can be changed within the widget.

The widgets use TradingView-hosted component modules from `widgets.tradingview-widget.com`. The implementation includes dark theme settings, responsive containers, visible attribution links, and a display-only disclosure.

## Historical prototype behaviour — and current state

- The historical prototype embedded TradingView's own UI and TradingView-provided data for human-readable display.
- **Current state:** the TradingView widget markup, CSS and external module script references have been removed from `index.html` on `design/a-to-z-intelligence-ux`.
- It does **not** call a TradingView market-data API; TradingView says it does not provide an API for extracting widget data.
- It does **not** scrape, export, persist, proxy, or redistribute TradingView widget data.
- It does **not** use TradingView data for automated trading, machine-driven decisions, order generation, price verification, or backend calculations.
- NEXORA's own Supabase market snapshots remain separate and continue to be withheld from public UI pending their existing provider-rights and access reviews.
- In the historical prototype, widget availability, supported exchanges, data freshness and any delays were controlled by TradingView.

## Licensing and release gate

TradingView's widget product pages describe the widgets as free to embed and retain default TradingView branding. Its general terms/policy page also contains broad restrictions on commercial usage and non-display use, unless separately permitted.

Because NEXORA is intended to become a public product and may ultimately be commercial, **do not treat this prototype integration as final commercial-use clearance**. Before enabling these widgets on any public NEXORA deployment, obtain written confirmation from TradingView that the exact intended use is permitted: (a) NEXORA as a crypto-intelligence/research product, (b) public end-user access, (c) any free, paid, advertising-supported or subscription model, (d) the three specific widgets and their displayed crypto market data, (e) the intended countries/territories, and (f) attribution and privacy requirements. Ask TradingView to identify any exchange/data-provider approvals or separate agreements required. A generic statement that widgets are free to embed is not sufficient. Until written approval is received, do not reintroduce the widgets, load TradingView scripts, or deploy them to a public product. Keep TradingView branding and attribution visible if permission is granted.

## Security and privacy

- No API key, account credential, or Supabase secret is used.
- No new Supabase query, table, grant, RLS policy, Edge Function, or provider configuration was added.
- The removed prototype loaded third-party TradingView JavaScript. Those scripts are no longer referenced by the current Markets page.
- The widgets are loaded from TradingView's official widget host; do not mirror or self-host the scripts.

## Verification limits

- Historical source inspection confirmed the component names, official script URLs, supported crypto widget presets, and configuration attributes against TradingView's widget documentation.
- Current source inspection confirms no TradingView widget elements, styles, or script URLs remain in `index.html` on this branch.
- The change is limited to the feature branch.
- No authenticated browser/device QA, live widget render test, privacy review, commercial-use confirmation, merge, or Cloudflare deployment is claimed.
- If a widget fails to load, the rest of the Markets page remains available; the embedded widgets are supplemental.

## Official references

- [TradingView free widgets](https://www.tradingview.com/widget/)
- [Widget getting started](https://www.tradingview.com/widget-docs/getting-started/)
- [Crypto coins screener widget](https://in.tradingview.com/widget-docs/widgets/screeners/crypto-mkt-screener/)
- [Crypto heatmap widget](https://il.tradingview.com/widget-docs/widgets/heatmaps/crypto-heatmap/)
- [Advanced chart widget](https://www.tradingview.com/widget-docs/widgets/charts/advanced-chart/)
- [Widget data FAQ](https://my.tradingview.com/widget-docs/faq/data/)
- [TradingView terms and policy](https://www.tradingview.com/policies/)


## Updated rights decision — 2026-12-05

A fresh review of the current TradingView policy text identified an explicit restriction: absent a separate agreement, TradingView does not permit commercial use of its services or APIs. The policy also prohibits non-display processing and creating products or services based on TradingView content, subject to express permission. The free-widget page confirms that widgets are provided free with default branding, but that statement alone does not settle whether a commercial crypto-intelligence platform may embed them.

**Release decision:** retain the three widgets only as an isolated, non-production prototype on this feature branch. Do not merge this integration into `main`, deploy it to Cloudflare Pages, monetize it, use its output in NEXORA's research/market database, or build dependent features until written approval is obtained. A permission request must describe NEXORA's product category, public access, monetization model, widgets, territories, attribution and any data-provider restrictions. No TradingView data may be scraped, extracted, cached, stored, redistributed, or used for calculations or AI/model workflows.

This document is a technical/product rights gate, not legal advice or a legal clearance.


## Follow-up implementation status — 2026-12-05

The Markets page on this feature branch has been changed to a provider-neutral interface. It presents a clear provider-approval-pending state, withheld quote and candle fields, a market-integrity status panel, and an empty chart surface. It does not connect to a replacement market feed. The three historical TradingView embeds, their CSS, and their external script imports have been removed from the page. This keeps the product interface usable for continued design work without implying that any market-data provider is approved.
