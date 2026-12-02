# NEXORA access model proposal

## Roles

- **Admin**: manages team roles, all research records and publication.
- **Analyst**: creates and updates research, project, funding, campaign and token intelligence records.
- **Reviewer**: reads internal research and updates editorial review records for evidence, reports and campaigns.
- **Public visitor**: reads the approved public directory and published/verified material only.
- **Service role**: used only by server-side ingestion functions; never shipped to browsers.

## Bootstrap

The proposed SQL creates `nexora_private.user_roles` and a private `has_any_role` predicate. It deliberately does not assign the first administrator automatically. The first admin must be assigned only after the founder has created and verified their Supabase Auth account.

Use the commented bootstrap statement at the bottom of `supabase/proposed/research-access.sql`, replacing the placeholder with the exact login email. Verify that exactly one row is inserted. Do not grant admin based on user-editable `user_metadata`.

## Publication boundaries

- Projects are proposed public only when `confidence_level` is `verified`, `corroborated` or `confirmed`. Their ecosystem links, founders and funding rounds inherit that same project-level gate; funding-investor links inherit the gate through their funding round.
- Investors and token reference/market data remain public read surfaces under the current product design; review the fields for personal or commercially sensitive data before adding columns.
- Provider directory rows are public only when `published = true` (and the provider table separately enforces verified-only publication).
- Campaigns are proposed public only when their confidence is verified/corroborated/confirmed.
- Research reports are public only when `publication_status = 'published'`.
- Token unlocks are public only when verification is verified/corroborated/confirmed.
- Sources, raw evidence, analyst notes, ingestion records and unpublished reports remain staff-only.
- No anonymous writes are granted.

These are proposed policies, not yet deployed. On the 2 December 2026 read-only check, the live `projects` table contained one `medium` and two `unverified` confidence records, with no `verified`, `corroborated` or `confirmed` projects. Therefore the stricter public project policy intentionally exposes no current project/founder/funding records until an analyst reviews and promotes them. Staff roles retain access to internal records. Verify current production data semantics and the UI's publication workflow before applying.
