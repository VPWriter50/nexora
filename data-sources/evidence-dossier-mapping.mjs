/**
 * Explicit evidence-to-dossier relationship contract.
 *
 * This module links an already-normalized claim/evidence record to one or
 * more existing NEXORA dossier entities. It is a pure validation boundary:
 * no entity search, identity resolution, matching, persistence, or UI action.
 * Every link is supplied explicitly. A link is never approved by inference.
 */

const ENTITY_TYPES = new Set(["project", "organization", "founder", "funding_round", "ecosystem", "investor"]);

// Relationship direction is from the evidence subject to the explicitly selected
// dossier target. Generic evidence associations may point to any supported type;
// directional predicates are restricted to semantically valid target types.
const RELATION_TARGETS = new Map([
  ["about", ENTITY_TYPES],
  ["mentions", ENTITY_TYPES],
  ["related_to", ENTITY_TYPES],
  ["founded_by", new Set(["founder"])],
  ["founder_of", new Set(["project", "organization"])],
  ["backed_by", new Set(["investor", "organization"])],
  ["investor_in", new Set(["project", "organization", "funding_round"])],
  ["issued_by", new Set(["organization"])],
  ["raised_in", new Set(["funding_round"])],
  ["member_of", new Set(["ecosystem"])],
  ["operates_in", new Set(["ecosystem"])],
]);
const RELATIONS = new Set(RELATION_TARGETS.keys());
const STATUSES = new Set(["proposed", "review_required", "approved", "rejected"]);
const METHODS = new Set(["explicit_identifier", "manual_review", "source_record_reference"]);

function fail(reason) {
  return { valid: false, reason, mappings: [] };
}
function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function iso(value) {
  if (value === undefined || value === null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
function optionalText(value, max = 1000) {
  if (value === undefined || value === null || value === "") return { valid: true, value: null };
  if (!nonEmpty(value) || value.trim().length > max) return { valid: false, value: null };
  return { valid: true, value: value.trim() };
}
function normalizeReviewer(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !nonEmpty(value.id)) return null;
  const reviewedAt = iso(value.reviewed_at);
  if (!reviewedAt) return null;
  const role = optionalText(value.role, 100);
  if (!role.valid) return null;
  return { id: value.id.trim(), role: role.value, reviewed_at: reviewedAt };
}

/**
 * @param {{
 *   evidence_ref: string,
 *   evidence: object,
 *   links: Array<object>,
 *   created_at: string|Date
 * }} input
 */
export function normalizeEvidenceDossierMappings(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("MAPPING_INPUT_REQUIRED");
  if (!nonEmpty(input.evidence_ref)) return fail("EVIDENCE_REF_MISSING");
  const evidence = input.evidence;
  if (!evidence || typeof evidence !== "object" || evidence.evidence_type !== "claim_evidence") {
    return fail("NORMALIZED_EVIDENCE_REQUIRED");
  }
  if (!nonEmpty(evidence.subject_ref)) return fail("EVIDENCE_SUBJECT_REF_MISSING");
  if (!Array.isArray(evidence.sources) || evidence.sources.length === 0) return fail("EVIDENCE_SOURCES_REQUIRED");

  const sourceRecordIds = new Set();
  for (const source of evidence.sources) {
    if (!source || !nonEmpty(source.source_id) || !nonEmpty(source.source_record_id)) {
      return fail("EVIDENCE_SOURCE_REFERENCE_INVALID");
    }
    sourceRecordIds.add(source.source_record_id);
  }

  const createdAt = iso(input.created_at);
  if (!createdAt) return fail("MAPPING_CREATED_AT_INVALID");
  if (!Array.isArray(input.links) || input.links.length === 0) return fail("MAPPING_LINKS_REQUIRED");

  const seen = new Set();
  const mappings = [];
  for (let index = 0; index < input.links.length; index += 1) {
    const link = input.links[index];
    if (!link || typeof link !== "object" || Array.isArray(link)) return fail("LINK_INVALID_" + index);
    if (!ENTITY_TYPES.has(link.target_entity_type)) return fail("TARGET_ENTITY_TYPE_INVALID_" + index);
    if (!nonEmpty(link.target_entity_id)) return fail("TARGET_ENTITY_ID_MISSING_" + index);
    if (!RELATIONS.has(link.relation_type)) return fail("RELATION_TYPE_INVALID_" + index);
    if (!RELATION_TARGETS.get(link.relation_type).has(link.target_entity_type)) {
      return fail("RELATION_TARGET_COMBINATION_INVALID_" + index);
    }

    const key = [link.target_entity_type, link.target_entity_id.trim(), link.relation_type].join("|");
    if (seen.has(key)) return fail("DUPLICATE_MAPPING_" + index);
    seen.add(key);

    const status = link.mapping_status ?? "proposed";
    if (!STATUSES.has(status)) return fail("MAPPING_STATUS_INVALID_" + index);
    if (!METHODS.has(link.mapping_method)) return fail("MAPPING_METHOD_INVALID_" + index);

    const targetLabel = optionalText(link.target_label, 300);
    const note = optionalText(link.mapping_note, 1500);
    if (!targetLabel.valid) return fail("TARGET_LABEL_INVALID_" + index);
    if (!note.valid) return fail("MAPPING_NOTE_INVALID_" + index);

    const sourceIds = link.supporting_source_record_ids ?? [];
    if (!Array.isArray(sourceIds) || sourceIds.some(id => !nonEmpty(id))) {
      return fail("SUPPORTING_SOURCE_IDS_INVALID_" + index);
    }
    const uniqueSourceIds = [...new Set(sourceIds.map(id => id.trim()))];
    if (uniqueSourceIds.some(id => !sourceRecordIds.has(id))) {
      return fail("SUPPORTING_SOURCE_NOT_ATTACHED_" + index);
    }

    const reviewer = link.reviewer === undefined || link.reviewer === null
      ? null : normalizeReviewer(link.reviewer);
    if (link.reviewer !== undefined && link.reviewer !== null && !reviewer) {
      return fail("MAPPING_REVIEWER_INVALID_" + index);
    }
    if ((status === "approved" || status === "rejected") && !reviewer) {
      return fail("MAPPING_DECISION_REQUIRES_REVIEWER_" + index);
    }
    if (status !== "approved" && status !== "rejected" && reviewer) {
      return fail("REVIEWER_WITHOUT_FINAL_DECISION_" + index);
    }

    mappings.push({
      evidence_ref: input.evidence_ref.trim(),
      evidence_claim_id: nonEmpty(evidence.claim_id) ? evidence.claim_id : null,
      evidence_subject_ref: evidence.subject_ref,
      target_entity_type: link.target_entity_type,
      target_entity_id: link.target_entity_id.trim(),
      target_label: targetLabel.value,
      relation_type: link.relation_type,
      mapping_status: status,
      mapping_method: link.mapping_method,
      supporting_source_record_ids: uniqueSourceIds,
      mapping_note: note.value,
      reviewer,
      created_at: createdAt,
      mapping_semantics: {
        explicit_link_only: true,
        entity_identity_is_not_inferred: true,
        mapping_status_is_not_claim_verification: true,
        mapping_status_is_not_confidence: true,
        mapping_does_not_change_evidence: true,
        relation_direction_is_evidence_subject_to_target: true,
      },
    });
  }

  return { valid: true, reason: "NORMALIZED", mappings };
}
