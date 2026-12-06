# NEXORA — Google Cloud Blockchain RPC rights and readiness review (2026-12-06)

## Decision

**Status: candidate infrastructure only; not approved for NEXORA ingestion or public product use.**

Google Cloud currently describes Blockchain RPC as a public-preview service, free during Preview, with Ethereum mainnet/testnet support and published capacity of up to 100 requests/second and 1 million requests/day. The documentation also explicitly places the service under Google's Pre-GA Offerings Terms. A $0 Preview price and successful RPC access do not grant NEXORA rights to retain, republish, redistribute, or commercially expose provider responses.

NEXORA should keep the source's existing catalogue permissions set to `not_approved`. Do not create an endpoint, store a project API key, call RPC methods, ingest responses, or publish RPC-derived observations until the terms and intended use have been reviewed.

## What is confirmed from official Google documentation

- Blockchain RPC is currently described as being in public Preview and free during that period.
- The product page describes Ethereum mainnet and testnet RPC access, HTTP JSON-RPC and WebSocket support, with a published Preview allowance of up to 100 requests/second and 1 million requests/day.
- The overview and quickstart state that the service is subject to the Pre-GA Offerings Terms and is provided as-is with potentially limited support.
- The quickstart requires a Google Cloud project and uses an endpoint containing a project API key. That key must remain server-side and must never be committed or logged.

## What is not confirmed

The public product/quickstart pages reviewed here do not by themselves establish NEXORA's rights for:

- commercial operation of a customer-facing crypto-intelligence product;
- caching or long-term retention of RPC responses;
- public display, derived analytics, or historical datasets;
- redistribution, exports, or a reusable downstream API;
- AI processing or model/dataset development;
- continued free availability, quota stability, or support commitments after Preview.

These questions must be answered against the applicable service-specific terms and the actual agreement attached to the Google Cloud project. Do not infer permission from the fact that Ethereum data is publicly available on-chain.

## Safe next steps

1. Keep the provider inactive and the source permission gate closed.
2. If NEXORA later seeks access, ask Google Cloud to confirm in writing whether the proposed use is allowed: query, short-lived processing, persistence, historical storage, derived analytics, AI processing, authenticated/public display, commercial use, and redistribution.
3. Confirm whether any request volume, endpoint, geography, project eligibility, or billing requirement changes during or after Preview.
4. Only after rights are confirmed, create a narrowly scoped server-side adapter and test it in an isolated non-production environment.
5. Preserve endpoint/method provenance, chain ID, block height/hash, observation time, and attribution where required. Continue to use the canonical chain-observation envelope and fail-closed permission/release gates.

## Official references reviewed on 2026-12-06

- Product and Preview pricing/limits: https://cloud.google.com/products/blockchain-rpc
- Overview and Pre-GA status: https://docs.cloud.google.com/blockchain-rpc/docs/overview
- Quickstart and API-key endpoint setup: https://docs.cloud.google.com/blockchain-rpc/docs/quickstart
- Quotas and limits: https://docs.cloud.google.com/blockchain-rpc/docs/quotas
- Google Cloud Terms: https://cloud.google.com/terms

## Scope of this review

Documentation-only review. No Google Cloud project was created or modified, no endpoint or API key was accessed, no RPC request was made, no dataset was downloaded, and no Supabase/GitHub/Cloudflare production setting was changed.
