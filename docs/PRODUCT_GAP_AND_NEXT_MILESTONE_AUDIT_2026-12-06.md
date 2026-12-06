# NEXORA Product Gap & Next-Milestone Audit

**Review date:** 6 December 2026  
**Branch:** `design/a-to-z-intelligence-ux`  
**Scope:** Documentation-only synthesis of the current delivery matrix, data-to-product audit, launch-readiness record, design QA plan, and provider-permission plan.

## Executive decision

NEXORA is a working pre-release foundation, not a complete A–Z intelligence product and not ready for commercial production launch. The highest-value immediate milestone remains completing and accepting the Project Intelligence dossier—including the Sources state—before implementing additional screens. This is a design/contract milestone, not authorization to modify production systems.

The latest quality gate for commit `b1155276059c66a6194e1c7e406eb798b8a026b1` completed successfully (run #202). PR #2 remains open, draft, unmerged, and mergeable. Main remains unchanged.

## Verified strengths

- Responsive static application shell and existing navigation are implemented on the isolated design branch.
- Ecosystem and token registry metadata are connected to the public frontend.
- Signed-in users have an authenticated research catalogue backed by curated research views.
- Evidence, sources, founders, and funding relationships exist in the backend and support a meaningful Project Intelligence vertical slice.
- Watchlist, private notes, organization membership/profile, and public organization-profile foundations exist.
- Provider-neutral on-chain observation, normalization, permission-gate, and synthetic-fixture modules have automated tests.
- Read-only backend audits and verified backup/restore work provide an operational foundation.

These strengths do not imply every dataset is complete, licensed for redistribution, or ready for public exposure.

## Product gaps by priority

| Priority | Product area | Current state | Next work | Gate |
|---|---|---|---|---|
| P0 | Project Intelligence dossier | Authenticated catalogue and evidence/funding/founder views exist; desktop/mobile overview designs exist | Finish Sources desktop visual inspection, create mobile Sources, verify mapping, empty/partial states, responsive and accessibility behavior | Figma acceptance and owner approval before frontend work |
| P0 | Authentication and authorization | Auth UI and owner-scoped/workspace foundations exist | Verify email delivery/redirects/session restoration/sign-out and two-account isolation; test organization role boundaries | Real authenticated browser E2E; do not weaken RLS/grants |
| P0 | Provider rights and public data | Some reference data is displayed; several stored feeds/snapshots remain withheld or internal-only | Obtain written/account-specific rights for intended display, caching, retention, commercial use and redistribution; preserve attribution | No new feed activation or public exposure before permission |
| P0 | Legal and trust | Product caveats and source-rights documentation exist; public legal package incomplete | Review Privacy Policy, Terms, attribution, risk/non-advice disclosures and contact route; confirm brand/trademark position | Legal review before public commercial launch |
| P1 | Markets and token intelligence | Token metadata connected; market snapshots intentionally withheld from public display | Define licensed server-side contract with provider, observed-at, freshness, reconciliation and unavailable states | Rights, access and security review |
| P1 | Governance | Snapshot governance tables/views and mappings exist | Build narrow proposal/activity slice with mapping confidence, source attribution, timestamps and coverage caveats | Confirm view security, grants, rights and provenance |
| P1 | Network explorer | Chain registries and selected network snapshots exist | Choose one chain family; add canonical identity, observed-at, source and coverage labels | Provider-specific permission and safe-view review |
| P1 | Workspace | Watchlist, notes and company foundations exist; zero-row cases and role workflows need QA | Verify two-account isolation, session switching, invitation lifecycle, role checks and empty/error states | Authenticated E2E and authorization review |
| P2 | Testnets, airdrops, token launches | Prototype screens; campaign table empty in prior integration audit | Build verified opportunity/event schema, eligibility evidence, lifecycle and anti-scam review before claiming coverage | Real reviewed records and source rights |
| P2 | News and reports | Official feed review foundation; reports empty in prior audit | Editorial review, citation/versioning, publication rights and approval workflow | No public publication from internal-review feeds |
| P2 | Alerts | Configuration prototype only | Trigger evaluation, delivery channels, retries, preferences and audit trail | End-to-end delivery and abuse/security review |
| P2 | Admin/research operations | Internal queues and organization admin foundations | Server-backed review decisions, least privilege, immutable audit and operational safety | Staff-role authorization and audit testing |

## Recommended delivery sequence

1. **Complete Project Intelligence design acceptance.** Inspect repaired desktop Sources frame, create mobile Sources, and complete responsive/accessibility review. Keep illustrative source records visibly synthetic.
2. **Freeze the data contract.** Confirm exact non-null `source_id` grouping; keep null IDs separate; preserve claim-level verification, confidence and reliability as distinct fields; validate HTTP(S) links; never infer publisher authenticity or source truth.
3. **Obtain owner design approval.** Only after desktop/mobile screenshots and acceptance checks are complete should frontend implementation be authorized.
4. **Implement the dossier vertical slice.** Use authenticated curated views, claim-level provenance, honest loading/empty/error/no-access states, and synthetic fixtures for deterministic UI tests. Do not broaden database access.
5. **Close authentication and workspace E2E gaps.** Verify two independent accounts, session switching, organization boundaries, role permissions and invitation flows.
6. **Resolve legal and provider rights.** Keep CoinGecko/CMC market snapshots, Etherscan authenticated data, The Graph, DefiLlama and other restricted/internal-only sources gated until exact intended uses are cleared in writing. Do not use CoinPaprika's personal-use Free tier for NEXORA.
7. **Choose one additional data vertical slice.** Markets is valuable only after licensing and a secure data contract are approved; governance or one network family may be preferable if their rights and provenance are clearer.
8. **Run release QA and prepare institutional/funding materials.** Present the product honestly as a pre-release working preview until auth, provider, legal, deployment, accessibility and browser checks are complete.

## Explicit non-goals

- No production Supabase schema, data, Auth, RLS, grants, Edge Functions, secrets or scheduled jobs changes.
- No provider activation, live endpoint probing, key access or new data ingestion.
- No frontend implementation before design acceptance and explicit owner approval.
- No Cloudflare deployment, PR merge, outreach or funding application submission without explicit owner approval.
- No paid plan, paid credits, paid APIs, auto-billing or new recurring cost.

## Current design acceptance status

- Project Intelligence desktop and mobile overview frames exist.
- Desktop Sources frame `51:218` has been structurally repaired; screenshot-based visual acceptance is pending because the free Figma tool allowance was exhausted.
- Mobile Sources frame has not yet been created.
- Sources fixture acceptance matrix is documented but must not be executed as frontend implementation until the design gate is cleared.
- Responsive checks at 360px/320px, keyboard/focus review, screen-reader review, authenticated browser testing and owner approval remain outstanding.

## Decision

**Next action: resume Figma Sources design QA when the free allowance is available, then obtain owner approval.** In parallel, keep CI and documentation healthy and prepare a synthetic-only test suite. Do not start another public-facing data integration until the dossier, authorization and provider-rights gates are closed.
