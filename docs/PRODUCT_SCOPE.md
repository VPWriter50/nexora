# NEXORA product scope

## Product promise

NEXORA is an evidence-first crypto intelligence workspace. It should help users discover, monitor, evaluate and research crypto ecosystems, protocols, projects, tokens, fundraising activity and participation opportunities without presenting unverified claims as facts.

## Core product areas

1. **Market and ecosystem intelligence** — tokens, chains, protocols, TVL, market snapshots, liquidity and historical observations.
2. **Project intelligence** — project profiles, sectors, stage, founders, backers, funding rounds, token status, milestones and updates.
3. **Participation intelligence** — testnets, airdrops, campaigns, token sales, eligibility notes, deadlines and official links.
4. **Research desk** — source collection, claims, evidence, tokenomics, risk reviews, research notes and publishable reports.
5. **Monitoring** — watchlists, change detection, alerts and scheduled refreshes.
6. **Intelligence automation** — provider ingestion, normalization, deduplication, provenance, freshness checks and human review.
7. **AI-assisted analysis** — extraction and drafting only; never silently publish or convert generated assertions into verified facts.

## Evidence contract

Every material research claim should carry:
- one or more source records and canonical URLs;
- publisher/source type and retrieval timestamp;
- publication/effective date where known;
- evidence excerpt or structured extracted value;
- verification state (unreviewed, corroborated, disputed, rejected);
- confidence level with an explanation;
- analyst/reviewer and review timestamp for human decisions.

A missing source is a data gap, not permission to infer a fact. Provider-reported zero, unavailable, null and stale values must remain distinguishable.

## User-facing status vocabulary

- **Verified**: reviewed against primary or sufficiently authoritative evidence.
- **Corroborated**: supported by multiple independent sources but not fully primary-source verified.
- **Unverified**: collected but not yet reviewed.
- **Disputed**: conflicting evidence exists.
- **Stale**: source or observation is older than the configured freshness window.
- **Unavailable**: source did not provide a value.
- **Provider-reported zero**: the provider explicitly returned numeric zero.

## Release principles

- Preserve current GitHub, Supabase and Cloudflare assets.
- Keep production changes behind reviewed pull requests and explicit deployment approval.
- Keep provider credentials and service-role keys server-side.
- Start with reliable free/public sources; disclose rate limits and coverage gaps.
- Never claim a feature is operational until its full workflow is tested end to end.
