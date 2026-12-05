# NEXORA A–Z product delivery matrix

**Snapshot:** 5 December 2026  
**Scope:** Current single-file frontend, existing Supabase schema/views, and documented provider-rights boundaries. This is a delivery and acceptance map, not a claim that every module is complete.

## Current implementation reality

The current app is a static `index.html` application with 22 primary navigation destinations and a route-only public-company profile. The source-level inventory has no duplicate HTML IDs; browser/runtime, real-device, accessibility and two-account E2E execution remain outstanding.

| Product surface | Current foundation | Data source / access boundary | Remaining product work |
|---|---|---|---|
| Overview | Workspace shell and registry summaries | Public ecosystem/token metadata; no invented market totals | Replace static/sample counts with clearly sourced values; configurable widgets and activity |
| Discover | Local candidate cards/search and authenticated research catalogue | Local drafts; authenticated curated research views | Unified search across entity types, filters, sorting and pagination |
| Ecosystems | Public ecosystem registry | `ecosystems`; provider-dependent TVL withheld | Profiles, chain relationships, source/freshness and coverage |
| Intelligence | Authenticated project catalogue/dossiers | `v_research_project_catalog`, evidence, founders, funding views | Claim-level evidence drill-down, confidence and provenance |
| Watchlist | Local fallback plus owner-scoped cloud sync | `user_watchlist_items` | Two-account isolation, entity types, saved views and empty/error UX |
| Research notes | Private notes UI | Owner-scoped `research_notes` | Entity/source linking, conflict and session-switch E2E |
| Company | Organization profile and team surfaces | Organization membership/profile objects and protected operations | Role matrix, invitation lifecycle, audit and authorization E2E |
| Markets & DeFi | Provider-neutral shell and restricted reference feeds | Alternative.me attribution; Frankfurter reference rates; DefiLlama withheld | Licensed market-data contract, freshness/reconciliation UI, exchange/pool coverage |
| Funding & backers | Sparse funding records and investor research | Funding rounds, investors, evidence; four rounds at prior audit snapshot | Round verification, valuation/allocation fields, investor dossiers and completeness labels |
| Testnets | Research/prototype screen | No verified global opportunity catalogue | Opportunity schema, source verification, eligibility and lifecycle |
| Airdrops | Research/prototype screen | Campaign table empty at prior audit | Eligibility evidence, snapshots, anti-scam checks and review workflow |
| Token launches | Research/prototype screen | Campaign/sale coverage incomplete | ICO/IDO/IEO event model, launchpad directory, terms, allocation and vesting |
| Token intelligence | Token registry metadata | `tokens`; market values withheld | Tokenomics, unlocks, supply provenance, approved exchange markets |
| Lifecycle tracker | Partial milestone research surface | Project/research evidence | Sourced milestones, status history, confidence and stale/expired states |
| News | Internal official-feed review foundation | Official feed items are internal-review-only | Editorial approval, publication rights, dedupe and public article workflow |
| Tools | Provider/integration directory | Provider registry; internal metadata | Separate public tools from internal providers; verified destinations and capability claims |
| Research desk | Partial review workflow | Internal queues and evidence; staff-only | Database-backed decisions, role checks, immutable audit history |
| Research & reports | Empty report surface | `research_reports` had zero rows at prior audit | Authoring, citations, editorial sign-off, versioning and publication |
| Alerts | Configuration prototype | No verified production trigger/delivery path | Trigger evaluator, delivery channels, preferences, retries and audit |
| Admin | Organization admin foundation | Protected backend operations; operational data private | Least-privilege admin matrix, safe actions, confirmation and audit |
| Sources & credits | Provider registry and rights notes | Source-specific rights/attribution register | Point-of-use credits, review dates, permissions and expiry display |
| Methodology | Methodology documentation surface | NEXORA-owned definitions plus source-specific caveats | Metric formulas, coverage, confidence, limitations and version history |
| Public company profile | Route-only profile | Public organization profile view with visibility boundary | Slug/visibility edge cases, safe external links and responsive QA |

## Canonical entity and evidence contract

Every data-backed profile or metric should preserve:
- stable canonical entity ID (never join on display name);
- source ID, source URI and source record ID;
- observed/retrieved timestamps and explicit freshness state;
- schema/methodology version;
- permission record reference and operation scope;
- evidence status: verified, corroborated, unverified, disputed or expired;
- attribution text and link where required.

Missing data must remain missing. A source record or ingestion event is not verification; authenticated access is not redistribution permission; a populated table is not proof of coverage.

## Delivery sequence and acceptance

1. **Trust baseline:** close provider-rights, Auth hardening, RLS/grant and legal disclosures before widening public exposure.
2. **Project intelligence:** complete the authenticated dossier first; evidence and funding/founder relationships are the strongest existing product foundation.
3. **Ecosystem/network explorer:** integrate one source-approved chain family at a time with provenance, observed-at and coverage.
4. **Markets:** do not expose stored market snapshots until each provider's exact public/commercial display, caching and comparison rights are verified.
5. **Opportunities and launches:** implement only after campaign/event records, eligibility evidence, review and freshness are real.
6. **News and reports:** internal feed → editor review → approved evidence → rights check → public publication; never bypass review.
7. **Workspace and alerts:** complete account isolation and server-side trigger/delivery lifecycle before describing as production.
8. **A–Z completion:** every page must have working primary actions, loading/empty/stale/partial/error/no-access states, keyboard operation, mobile layout and tests.

No release is complete until the screen's data contract, source permission, backend access, interaction test, responsive test and ownership review all pass.
