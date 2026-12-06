/**
 * Provider-neutral, source-linked claim/evidence normalizer.
 *
 * This is a validation/normalization boundary, not a truth engine. It does not
 * fetch sources, extract text, infer claims, score sources, verify statements,
 * resolve entities, or write to a database. All source references and any
 * excerpt/locator must be explicitly supplied by an upstream reviewer or
 * adapter. Unknown rights and assessments remain unknown.
 */

const VERIFICATION = new Set(["unverified", "pending", "verified", "disputed"]);
const SOURCE_TRUST = new Set(["unassessed", "low", "medium", "high"]);
const RIGHTS = new Set(["unknown", "review_required", "allowed", "restricted"]);
const MAX_EXCERPT_LENGTH = 1000;
const MAX_LOCATOR_LENGTH = 300;

function fail(reason) {
  return { valid: false, reason, evidence: null };
}
function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function iso(value) {
  if (value === undefined || value === null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
function optionalText(value, maxLength = 2000) {
  if (value === undefined || value === null || value === "") return { valid: true, value: null };
  if (!nonEmpty(value) || value.trim().length > maxLength) return { valid: false, value: null };
  return { valid: true, value: value.trim() };
}
function validUri(value) {
  if (!nonEmpty(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function jsonValue(value) {
  if (value === null || ["string", "number", "boolean"].includes(typeof value)) {
    return typeof value !== "number" || Number.isFinite(value);
  }
  if (Array.isArray(value)) return value.every(jsonValue);
  if (typeof value !== "object") return false;
  return Object.values(value).every(jsonValue);
}

function normalizeSourceReference(source, index) {
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    return { valid: false, reason: "SOURCE_REFERENCE_INVALID_" + index };
  }
  if (!nonEmpty(source.source_id)) return { valid: false, reason: "SOURCE_ID_MISSING_" + index };
  if (!nonEmpty(source.source_record_id)) return { valid: false, reason: "SOURCE_RECORD_ID_MISSING_" + index };
  if (!validUri(source.source_uri)) return { valid: false, reason: "SOURCE_URI_INVALID_" + index };
  if (!nonEmpty(source.source_type)) return { valid: false, reason: "SOURCE_TYPE_MISSING_" + index };

  const retrieved = iso(source.retrieved_at);
  if (!retrieved) return { valid: false, reason: "SOURCE_RETRIEVED_AT_INVALID_" + index };
  const published = source.published_at === undefined || source.published_at === null
    ? null : iso(source.published_at);
  if (source.published_at !== undefined && source.published_at !== null && !published) {
    return { valid: false, reason: "SOURCE_PUBLISHED_AT_INVALID_" + index };
  }

  const excerpt = optionalText(source.excerpt, MAX_EXCERPT_LENGTH);
  const locator = optionalText(source.locator, MAX_LOCATOR_LENGTH);
  const attribution = optionalText(source.attribution, 500);
  const licence = optionalText(source.licence_id, 120);
  if (!excerpt.valid) return { valid: false, reason: "SOURCE_EXCERPT_INVALID_" + index };
  if (!locator.valid) return { valid: false, reason: "SOURCE_LOCATOR_INVALID_" + index };
  if (!attribution.valid) return { valid: false, reason: "SOURCE_ATTRIBUTION_INVALID_" + index };
  if (!licence.valid) return { valid: false, reason: "SOURCE_LICENCE_INVALID_" + index };

  const rightsStatus = source.rights_status ?? "unknown";
  if (!RIGHTS.has(rightsStatus)) return { valid: false, reason: "SOURCE_RIGHTS_STATUS_INVALID_" + index };

  return {
    valid: true,
    source: {
      source_id: source.source_id.trim(),
      source_record_id: source.source_record_id.trim(),
      source_uri: source.source_uri.trim(),
      source_type: source.source_type.trim(),
      retrieved_at: retrieved,
      published_at: published,
      locator: locator.value,
      excerpt: excerpt.value,
      attribution: attribution.value,
      licence_id: licence.value,
      rights_status: rightsStatus,
    },
  };
}

/**
 * Normalize one factual claim and its explicitly supplied source references.
 * Defaults are deliberately conservative: unverified, unassessed, unknown,
 * and no confidence score. Verification is never inferred from source count.
 */
export function normalizeEvidenceRecord(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("EVIDENCE_RECORD_REQUIRED");
  if (!nonEmpty(input.subject_ref)) return fail("SUBJECT_REF_MISSING");
  if (!nonEmpty(input.predicate)) return fail("PREDICATE_MISSING");
  if (!nonEmpty(input.claim_text)) return fail("CLAIM_TEXT_MISSING");
  if (!Object.hasOwn(input, "claim_value") || !jsonValue(input.claim_value)) {
    return fail("CLAIM_VALUE_INVALID");
  }
  if (!Array.isArray(input.sources) || input.sources.length === 0) return fail("SOURCES_REQUIRED");

  const sources = [];
  for (let index = 0; index < input.sources.length; index += 1) {
    const normalized = normalizeSourceReference(input.sources[index], index);
    if (!normalized.valid) return fail(normalized.reason);
    sources.push(normalized.source);
  }

  const observedAt = input.observed_at === undefined || input.observed_at === null
    ? null : iso(input.observed_at);
  if (input.observed_at !== undefined && input.observed_at !== null && !observedAt) {
    return fail("OBSERVED_AT_INVALID");
  }
  const createdAt = iso(input.created_at);
  if (!createdAt) return fail("CREATED_AT_INVALID");

  const verificationStatus = input.verification_status ?? "unverified";
  if (!VERIFICATION.has(verificationStatus)) return fail("VERIFICATION_STATUS_INVALID");
  const sourceTrust = input.source_trust ?? "unassessed";
  if (!SOURCE_TRUST.has(sourceTrust)) return fail("SOURCE_TRUST_INVALID");

  const confidence = input.confidence ?? null;
  if (confidence !== null && (typeof confidence !== "number" ||
      !Number.isFinite(confidence) || confidence < 0 || confidence > 1)) {
    return fail("CONFIDENCE_INVALID");
  }

  const claimId = optionalText(input.claim_id, 200);
  const claimScope = optionalText(input.claim_scope, 500);
  const verificationNote = optionalText(input.verification_note, 2000);
  if (!claimId.valid) return fail("CLAIM_ID_INVALID");
  if (!claimScope.valid) return fail("CLAIM_SCOPE_INVALID");
  if (!verificationNote.valid) return fail("VERIFICATION_NOTE_INVALID");

  const reviewer = input.reviewer ?? null;
  if (reviewer !== null && (!reviewer || typeof reviewer !== "object" ||
      Array.isArray(reviewer) ||
      (reviewer.id !== undefined && !nonEmpty(reviewer.id)) ||
      (reviewer.reviewed_at !== undefined && !iso(reviewer.reviewed_at)))) {
    return fail("REVIEWER_INVALID");
  }

  return {
    valid: true,
    reason: "NORMALIZED",
    evidence: {
      evidence_type: "claim_evidence",
      claim_id: claimId.value,
      subject_ref: input.subject_ref.trim(),
      predicate: input.predicate.trim(),
      claim_text: input.claim_text.trim(),
      claim_value: input.claim_value,
      claim_scope: claimScope.value,
      sources,
      observed_at: observedAt,
      created_at: createdAt,
      verification_status: verificationStatus,
      verification_note: verificationNote.value,
      reviewer: reviewer ? {
        id: reviewer.id?.trim() ?? null,
        reviewed_at: iso(reviewer.reviewed_at),
      } : null,
      source_trust: sourceTrust,
      confidence,
      confidence_scale: confidence === null ? null : "0_to_1",
      assessment_separation: {
        verification_is_not_confidence: true,
        source_trust_is_not_claim_verification: true,
        source_count_does_not_imply_verification: true,
      },
    },
  };
}
