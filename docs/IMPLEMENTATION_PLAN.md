# NEXORA implementation plan

## Stage 0 — preserve and establish a safe delivery path
- Retain the 27 November archive as a historical reference only; it is not a fresh recovery baseline and must not satisfy the current export/restore release gate.
- Keep all work on `build/nexora-production-foundation` until reviewed.
- Generate database types from the live Supabase schema.
- Record current provider jobs, deployed function versions and production schema.
- No production SQL, function deployment or Cloudflare production change from this branch.

## Stage 1 — backend security and data contracts
- Reduce Data API grants to least privilege.
- Preserve public read access only for the four market/ecosystem read tables.
- Restrict research, funding and ingestion tables from anonymous client access.
- Harden the event-trigger helper without disabling automatic RLS enforcement.
- Introduce explicit administrator/analyst/reviewer authorization using trusted server-side role data, never user-editable metadata.
- Add idempotent ingestion, per-record outcomes, provider freshness and source provenance.
- Validate all provider payloads before writes and preserve raw payloads for audit.

## Stage 2 — real application workflows
- Replace static/sample research rows with database-backed views.
- Add authentication and role-gated research administration.
- Add project profiles, sources, evidence, review queues and report lifecycle.
- Persist watchlists and saved filters.
- Make all create/update/review actions transactional and auditable.
- Add useful empty, loading, error, stale and partial-data states.

## Stage 3 — intelligence coverage
- Add and validate source connectors incrementally.
- Separate discovery from verification and publication.
- Add testnet, airdrop, token-sale and fundraising records with canonical evidence.
- Add deduplication, entity resolution and change detection.
- Add AI extraction/drafting behind a reviewer approval gate.

## Stage 4 — production readiness
- Automated tests for ingestion, authorization, evidence status transitions and UI workflows.
- Accessibility, responsive behavior and performance checks.
- CI checks and reproducible Cloudflare Pages preview builds.
- Operational runbooks, backup verification and recovery drills.
- Production rollout only after a reviewed PR, migration rehearsal and explicit approval.

## Current branch progress (2 December 2026)

- The live read-only dashboard and authenticated research, project/funding, personal workspace and ingestion-review pages are implemented in the feature branch.
- The branch contains a multi-source candidate collector for DefiLlama protocols/chains/stablecoins/DEX/options/fees/open interest, Alternative.me sentiment, Ethereum Chain Registry metadata and GitHub repository discovery.
- Alternative.me sentiment is materialized to a separate RLS-protected public snapshot table; the dashboard reads cached snapshots and displays the required adjacent attribution rather than calling the provider on every page view.
- Optional DEX Screener, GeckoTerminal, Mempool.space, Binance Spot and Kraken adapters are implemented behind disabled-by-default flags pending terms review.
- A run-scoped unique key and staff-only ingestion review access are proposed in SQL; the migrations remain unapplied.
- The staff review inbox now compares incoming candidates against the existing project/token registry using exact normalized name/slug/symbol matches and exact contract-address matches. These are explicitly labelled possible matches for human review; no record is automatically marked duplicate or published.
- The ingestion inbox now compares repeated observations of the same provider record across loaded runs, showing changed normalized fields or an unchanged status. It explicitly says when no earlier observation is present in the loaded review window rather than mislabelling a candidate as new. Registry state is initialized explicitly before matching.
- Project matching also recognizes exact GitHub owner/repository identity when a registered project's website URL is its GitHub repository. Host and path must match exactly; it does not use fuzzy repository-name matching.
- CI now runs browser smoke checks and Deno type-checks for the Edge Function sources. The Ethereum Foundation RSS/Atom parser has executable regression fixtures for malformed feeds, external/HTTP URLs, credential URLs, invalid Unicode, DTD declarations and size limits.
- Provider transport is isolated in `http-client.mjs`: it enforces 2 MiB text and 12 MiB JSON response limits, retries transient HTTP failures, defers when Retry-After exceeds five seconds, and has mocked regression tests for 503 retry, 429 deferral and oversized responses. Each provider is limited to four concurrent endpoint tasks; candidate evidence URLs must be HTTPS and cannot contain embedded credentials.
- GitHub lead discovery now also searches public repositories for blockchain grants, Web3 ecosystem grants, accelerators and hackathons. These remain unverified leads, not confirmed opportunities.
- The GitHub-reviewed global Advisory Database is now ingested for Go, Rust, npm, Maven, GitHub Actions, other, Python (pip), NuGet, Composer, RubyGems, Erlang, Dart (pub) and Swift package ecosystems. The six initial ecosystems request up to three pages (300 advisories) and the seven additional ecosystems up to two pages (200 advisories) per run; provider concurrency remains capped at four tasks. This is a bounded recent window, not a complete historical mirror. These are dependency vulnerability candidates only; the analyst must establish whether a package is used by a specific crypto project before associating risk, and they are never auto-labelled as protocol exploits.
- The HTTP transport, bounded concurrency, alert evaluator and conservative entity-match hints are committed on the feature branch. Price alerts now reject missing, stale and future-dated market snapshots (48-hour default; configurable 1–168 hours), and alert rules/unlock rows are paginated with explicit 5,000-row truncation indicators. Unlock token metadata is batch-loaded to avoid per-unlock database requests.
- The alert evaluator's expanded freshness and pagination safeguards are covered by branch smoke assertions. GitHub security-advisory ingestion is also covered by the smoke suite and Deno type-check. Production deployment and full authenticated runtime validation remain separate steps.

## Acceptance criteria
A workflow is complete only when it can be performed through the UI, persisted to the intended database tables, reloaded in a fresh session, checked against RLS, and verified through logs or audit records. A visual mock or local-only state does not meet this criterion.

## Ingestion review usability
- The candidate inbox exposes a severity filter (critical, high, moderate, low and unrated/not applicable) and displays source-provided severity on each candidate. This is metadata from the source, not an independent NEXORA risk assessment; analysts must still establish whether affected packages are used by the project under review.


## Discovery categorization update

GitHub repository search results are now separated into typed candidate leads for testnets, airdrops/claim campaigns, grants, accelerators, hackathons and token launches. The original query and source evidence note are retained. This improves triage and future matching but does not replace official source connectors or verify that any opportunity is currently live.


## Security and migration validation update (2 December 2026)

- A fresh read-only Supabase privilege audit confirms broad table-level grants currently exist for both `anon` and `authenticated` across the public schema. RLS is enabled on the existing 23 tables, but least-privilege grants remain an outstanding production security task.
- The proposed public project, founder, ecosystem-link, funding-round and funding-investor policies now inherit a project confidence gate: only `verified`, `corroborated` or `confirmed` project records are public. Current production project data has no records in those states, so these public directory views will be empty until staff review.
- Provider verification now enforces current evidence, a 90-day review window, country scope, authenticated reviewer identity and database-stamped evidence timestamps. Public RLS hides expired or future-dated reviews.
- All 44 curated provider resources are seeded as private, unpublished, unverified drafts. No provider is automatically promoted or published.
- CI now rehearses the complete proposed SQL migration chain against a disposable PostgreSQL 17 Supabase-compatible fixture and tests least-privilege anonymous grants, preservation of the RLS event trigger and service-role permissions, publication gates, per-user workspace isolation, notifications, reviewer read-only access and provider evidence enforcement.
- The disposable fixture rehearsal is passing on the latest branch commit. A fresh owner-run manual logical export, isolated restore/rehearsal against that export, and full browser/Auth preview validation remain required before production rollout.


## Live database inventory captured (2 December 2026)

A read-only schema/access inventory is recorded in [`LIVE-DATABASE-INVENTORY-2026-12-02.md`](./LIVE-DATABASE-INVENTORY-2026-12-02.md). It captures the 23-table/233-column public schema, current row estimates, constraints, indexes, RLS coverage, policies, Data API grant breadth and event-trigger baseline. It is metadata documentation only—not a restorable backup. The inventory confirms that both `anon` and `authenticated` have table-level grant rows on all 23 public tables (161 privilege rows each), so the least-privilege remediation remains important. No production data or permissions were changed during capture.


## Performance advisor follow-up — 2 December 2026

A read-only Supabase performance-advisor scan identified eight foreign keys without covering indexes. Added a separate additive migration proposal (`supabase/proposed/performance-indexes.sql`) and extended the disposable PostgreSQL fixture/assertions to verify all eight. Nine unused-index warnings were deliberately not acted on; counters on a small or newly built dataset are not sufficient evidence for safe index removal.


## Release gate consolidation (3 December 2026)

A consolidated operator checklist is available in [RELEASE-GATE-CHECKLIST.md](RELEASE-GATE-CHECKLIST.md). It records the verified branch/CI state, the exact Free-plan manual logical-export and isolated-restore requirements, security review controls, provider-by-provider permission checks, preview acceptance tests and explicit production promotion sequence. Current decision remains NO-GO for production promotion until those evidence-based gates are satisfied.
