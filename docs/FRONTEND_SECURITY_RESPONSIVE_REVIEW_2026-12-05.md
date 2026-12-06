# NEXORA frontend security and responsive source review

**Review date:** 5 December 2026  
**Target:** current development branch frontend.  
**Method:** static source inspection and automated Node assertions; not a penetration test or browser QA.

## Findings verified in source

- 22 primary navigation destinations resolve to matching page sections; no duplicate HTML IDs were found.
- The browser Supabase credential is a `sb_publishable_` key. No service-role key is embedded; the source comment explicitly warns against doing so.
- Public browser code contains no direct DefiLlama or CoinGecko API host and no query to token market snapshots, ecosystem metric snapshots or the provider-dependent research metrics view.
- Alternative.me attribution appears immediately beside the Fear & Greed value; Frankfurter attribution appears beside the USD/INR reference value.
- All 60 links using `target="_blank"` include `rel="noopener"`.
- An HTML escaping helper is present and used by local-draft render paths. Session-transition guards and bounded local draft handling remain in the source.
- Public fetch helpers use abort timeouts. The app has responsive breakpoints and a mobile bottom navigation / More sheet.
- CI now repeats the rights, key type, attribution, external-link, navigation and responsive source assertions.

## Remaining security and QA work

Static checks do not prove absence of all DOM-XSS, runtime Supabase RLS/grant correctness, two-account isolation, authentication delivery/redirect behaviour, leaked-password protection, browser console/network correctness, mobile touch behaviour, keyboard flow, contrast, screen-reader usability, or deployed Cloudflare parity/headers/TLS.

Use `docs/FRONTEND_BROWSER_TEST_CHECKLIST.md` for manual verification. Record exact URL, deployed SHA, device/browser, tester, result and redacted evidence. Do not execute production mutations or deploy without explicit owner approval.

## Workflow efficiency

The quality gate runs on pushes to `main` and on pull requests targeting `main`. It no longer runs a second identical push workflow for the development branch when that branch already has an open PR.
