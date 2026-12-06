
- [Offline AWS Bitcoin row mapper](data-sources/aws-bitcoin-mapper.mjs) and [precision/provenance fixture tests](data-sources/aws-bitcoin-mapper.test.mjs). Like the Ethereum mapper, it excludes floating-point value/fee fields rather than fabricating exact satoshi amounts.

- [Fail-closed chain release preflight](data-sources/chain-release-gate.mjs) composes per-source permission checks, batch quality checks and observation-to-permission provenance matching. It is a pure local gate: it does not fetch, persist, publish or activate data. Run its tests with `node --test data-sources/chain-release-gate.test.mjs`.
- [Offline fixture pipeline](data-sources/offline-fixture-pipeline.mjs) validates synthetic/local BTC and ETH rows using the existing mappers and batch checks. It reports rejected rows and always withholds publication pending source-rights approval. Synthetic sample: [Bitcoin block fixture](data-sources/fixtures/aws-bitcoin-block.synthetic.json). Run with `node --test data-sources/offline-fixture-pipeline.test.mjs`.

## Offline dataset reconciliation

- [Offline dataset reconciliation](data-sources/offline-dataset-reconciliation.mjs) combines local fixture-pipeline batches into a deterministic audit summary. It detects malformed and duplicate batches, repeated source record IDs, canonical duplicates across sources, cross-source fact conflicts, and schema-version drift. It never repairs records, grants source rights, writes to a database, activates providers, or publishes data.
- Run focused tests with `node --test data-sources/offline-dataset-reconciliation.test.mjs`. Structural success is not release approval; source-rights approval and the separate release preflight remain mandatory.

## Data intake and product delivery

- [Google Cloud Blockchain RPC rights review](docs/GOOGLE_CLOUD_BLOCKCHAIN_RPC_REVIEW_2026-12-06.md) — confirms Preview pricing/quotas and keeps commercial, retention, public-display and redistribution rights gated pending review.

- [Free data access and provider partnership plan](docs/DATA_PROVIDER_ACCESS_AND_PARTNERSHIP_PLAN_2026-12-06.md) — provider priorities, current credentials, licensing distinctions, outreach sequence and release gates.
- [Live data integration audit](docs/LIVE_DATA_INTEGRATION_AUDIT_2026-12-06.md) — read-only Supabase inventory, current Etherscan / The Graph / market-data coverage, and the next safe integration steps.
- [Provider partnership outreach drafts](docs/PROVIDER_PARTNERSHIP_OUTREACH_DRAFTS_2026-12-06.md) — tailored draft inquiries for CoinGecko, CoinMarketCap, The Graph Foundation and Etherscan; not sent.


- [Real dataset intake and validation protocol](docs/REAL_DATASET_INTAKE_AND_VALIDATION.md)
- [A–Z product delivery matrix](docs/A_TO_Z_PRODUCT_DELIVERY_MATRIX_2026-12-05.md)
- [Project Intelligence profile design handoff](docs/PROJECT_INTELLIGENCE_PROFILE_DESIGN_HANDOFF_2026-12-05.md) — responsive dossier layout, evidence/funding/team content, access boundaries and implementation acceptance gates.
- [Figma Project Intelligence dossier build blueprint](docs/FIGMA_PROJECT_INTELLIGENCE_DOSSIER_BUILD_BLUEPRINT_2026-12-05.md) — maps the existing Figma canvas and specifies new desktop/mobile frames 21–22 without overwriting current screens.
- [Project Intelligence live Supabase audit](docs/PROJECT_INTELLIGENCE_LIVE_SUPABASE_AUDIT_2026-12-05.md) — read-only confirmation of view definitions, invoker security, grants, RLS, current record counts and evidence quality.
- [Project Intelligence dossier QA plan](docs/PROJECT_INTELLIGENCE_DOSSIER_QA_PLAN_2026-12-05.md) — desktop/mobile acceptance checks, provenance rules, and confirmed confidence-scale and data-coverage caveats.
- The local real-dataset intake gate requires a source-matched, time-bounded permission record and verifies payload checksum, row count, identity uniqueness and timestamps. It does not fetch or persist provider data.

- [Frontend security and responsive source review](docs/FRONTEND_SECURITY_RESPONSIVE_REVIEW_2026-12-05.md)
