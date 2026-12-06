# NEXORA Evidence-to-Dossier Mapping Contract

**Status:** provider-neutral contract and synthetic fixtures only.  
**Scope:** explicit association of normalized claim/evidence records with existing dossier entities.  
**No database migration, entity resolution, API call, provider activation, or frontend integration is included.**

## Purpose

The evidence normalizer creates source-linked claims. This mapping contract defines how a claim can be associated with one or more NEXORA dossier records while retaining the original evidence and its review state.

Supported dossier entity types:

- `project`
- `organization`
- `founder`
- `funding_round`
- `ecosystem`

Entity IDs are opaque stable identifiers. The contract does not assume all NEXORA tables use the same ID format.

## Link record

Each link contains:

| Field | Meaning |
|---|---|
| `evidence_ref` | Stable reference to the normalized evidence record |
| `evidence_claim_id` | Optional claim identifier already present in the evidence |
| `evidence_subject_ref` | Original subject reference; never rewritten |
| `target_entity_type` / `target_entity_id` | Exact dossier entity selected by the caller/reviewer |
| `target_label` | Optional display label supplied by the caller |
| `relation_type` | Explicit relationship such as `about`, `founded_by`, `backed_by`, `issued_by`, `raised_in`, `member_of`, `operates_in` or `related_to` |
| `mapping_status` | `proposed`, `review_required`, `approved` or `rejected` |
| `mapping_method` | `explicit_identifier`, `manual_review` or `source_record_reference` |
| `supporting_source_record_ids` | Optional subset of source record IDs already attached to the evidence |
| `mapping_note` | Optional reviewer/context note |
| `reviewer` | Required for final approved/rejected decisions; includes reviewer ID and timestamp |

## Independent states

Do not conflate these concepts:

1. **Claim verification** describes the assessment of the factual claim.
2. **Source trust** describes an assessment of a source.
3. **Claim confidence** is an optional confidence score.
4. **Dossier mapping status** describes whether a claim-to-entity relationship is proposed, awaiting review, approved or rejected.

An approved dossier mapping does not verify the claim. A verified claim does not automatically approve an entity mapping. A source identifier or matching name is not sufficient to establish entity identity.

## Safety and integrity rules

- Every target entity and relationship must be supplied explicitly. No fuzzy search, automatic matching, entity creation or ID rewriting occurs.
- Mapping status defaults to `proposed`; it is never inferred from source count, source trust, verification status or confidence.
- `approved` and `rejected` require reviewer identity and a valid review timestamp.
- Supporting source record IDs must already exist in the evidence record; orphaned references are rejected.
- Duplicate links to the same target type, target ID and relation are rejected.
- Evidence and its source references are passed through unchanged; mapping cannot mutate the claim, source metadata or verification status.
- No database persistence, permissions, UI visibility or public-display rights are granted by this contract.
- Data rights remain governed by the source permission registry. Mapping a record does not make its excerpt or dataset eligible for display or redistribution.

## Implementation

- Module: `data-sources/evidence-dossier-mapping.mjs`
- Tests: `data-sources/evidence-dossier-mapping.test.mjs`
- Test command: `node --test data-sources/evidence-dossier-mapping.test.mjs`

This is a pure validation contract intended to be integrated only after the actual dossier table IDs, relationship semantics, grants/RLS, and editorial workflow are inspected and approved.
