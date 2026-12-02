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

- Project, ecosystem relationship, founder, investor, funding, token and provider directory rows are proposed public read surfaces.
- Campaigns are proposed public only when their confidence is verified/corroborated/confirmed.
- Research reports are public only when `publication_status = 'published'`.
- Token unlocks are public only when verification is verified/corroborated/confirmed.
- Sources, raw evidence, analyst notes, ingestion records and unpublished reports remain staff-only.
- No anonymous writes are granted.

These are proposed policies, not yet deployed. Verify current production data semantics and the UI's publication workflow before applying.
