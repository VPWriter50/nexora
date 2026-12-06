import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEvidenceRecord } from "./evidence-normalizer.mjs";

const createdAt = "2026-12-06T12:00:00.000Z";
const base = {
  claim_id: "claim:project:funding:001",
  subject_ref: "project:example-protocol",
  predicate: "funding_round_amount",
  claim_text: "The project announced a funding round of USD 12 million.",
  claim_value: { amount: 12000000, currency: "USD" },
  claim_scope: "Announced round; not independently audited.",
  created_at: createdAt,
  sources: [
    {
      source_id: "official_project_blog",
      source_record_id: "post-2026-04",
      source_uri: "https://example.org/blog/funding-announcement",
      source_type: "official_announcement",
      retrieved_at: "2026-12-06T11:00:00Z",
      published_at: "2026-04-01T09:00:00Z",
      locator: "Funding announcement, paragraph 2",
      excerpt: "We are announcing a USD 12 million funding round.",
      attribution: "Example Protocol",
      licence_id: "review_required",
      rights_status: "review_required",
    },
    {
      source_id: "openalex",
      source_record_id: "https://openalex.org/W1234567890",
      source_uri: "https://openalex.org/works/W1234567890",
      source_type: "scholarly_metadata",
      retrieved_at: "2026-12-06T11:05:00Z",
      rights_status: "allowed",
      licence_id: "CC0-1.0",
    },
  ],
};

test("normalizes multiple explicit sources while defaulting to unverified and unassessed", () => {
  const result = normalizeEvidenceRecord(base);
  assert.equal(result.valid, true);
  assert.equal(result.evidence.verification_status, "unverified");
  assert.equal(result.evidence.source_trust, "unassessed");
  assert.equal(result.evidence.confidence, null);
  assert.equal(result.evidence.sources.length, 2);
  assert.equal(result.evidence.sources[0].excerpt, "We are announcing a USD 12 million funding round.");
  assert.equal(result.evidence.sources[1].excerpt, null);
  assert.equal(result.evidence.sources[0].rights_status, "review_required");
  assert.equal(result.evidence.assessment_separation.verification_is_not_confidence, true);
});

test("preserves explicitly supplied independent assessment dimensions without deriving one from another", () => {
  const result = normalizeEvidenceRecord({
    ...base,
    verification_status: "pending",
    source_trust: "high",
    confidence: 0.65,
    verification_note: "Primary source located; corroboration pending.",
    reviewer: { id: "reviewer-01", reviewed_at: "2026-12-06T11:30:00Z" },
  });
  assert.equal(result.valid, true);
  assert.equal(result.evidence.verification_status, "pending");
  assert.equal(result.evidence.source_trust, "high");
  assert.equal(result.evidence.confidence, 0.65);
  assert.equal(result.evidence.reviewer.id, "reviewer-01");
});

test("does not mark a claim verified merely because it has multiple sources", () => {
  const result = normalizeEvidenceRecord({ ...base, sources: [...base.sources, ...base.sources] });
  assert.equal(result.valid, true);
  assert.equal(result.evidence.verification_status, "unverified");
});

test("rejects missing claim identity, predicate, value, or sources", () => {
  assert.equal(normalizeEvidenceRecord(null).reason, "EVIDENCE_RECORD_REQUIRED");
  assert.equal(normalizeEvidenceRecord({ ...base, subject_ref: "" }).reason, "SUBJECT_REF_MISSING");
  assert.equal(normalizeEvidenceRecord({ ...base, predicate: "" }).reason, "PREDICATE_MISSING");
  const { claim_value, ...withoutValue } = base;
  assert.equal(normalizeEvidenceRecord(withoutValue).reason, "CLAIM_VALUE_INVALID");
  assert.equal(normalizeEvidenceRecord({ ...base, sources: [] }).reason, "SOURCES_REQUIRED");
});

test("fails closed on invalid source URI, retrieval time, excerpt and rights status", () => {
  assert.equal(normalizeEvidenceRecord({ ...base, sources: [{ ...base.sources[0], source_uri: "javascript:alert(1)" }] }).reason, "SOURCE_URI_INVALID_0");
  assert.equal(normalizeEvidenceRecord({ ...base, sources: [{ ...base.sources[0], retrieved_at: "not-a-date" }] }).reason, "SOURCE_RETRIEVED_AT_INVALID_0");
  assert.equal(normalizeEvidenceRecord({ ...base, sources: [{ ...base.sources[0], excerpt: "x".repeat(1001) }] }).reason, "SOURCE_EXCERPT_INVALID_0");
  assert.equal(normalizeEvidenceRecord({ ...base, sources: [{ ...base.sources[0], rights_status: "approved" }] }).reason, "SOURCE_RIGHTS_STATUS_INVALID_0");
});

test("rejects invalid verification, source trust and confidence values", () => {
  assert.equal(normalizeEvidenceRecord({ ...base, verification_status: "certain" }).reason, "VERIFICATION_STATUS_INVALID");
  assert.equal(normalizeEvidenceRecord({ ...base, source_trust: "excellent" }).reason, "SOURCE_TRUST_INVALID");
  assert.equal(normalizeEvidenceRecord({ ...base, confidence: 1.1 }).reason, "CONFIDENCE_INVALID");
  assert.equal(normalizeEvidenceRecord({ ...base, confidence: -0.1 }).reason, "CONFIDENCE_INVALID");
});

test("rejects invalid timestamps and does not accept non-HTTP source schemes", () => {
  assert.equal(normalizeEvidenceRecord({ ...base, created_at: "bad" }).reason, "CREATED_AT_INVALID");
  assert.equal(normalizeEvidenceRecord({ ...base, observed_at: "bad" }).reason, "OBSERVED_AT_INVALID");
  assert.equal(normalizeEvidenceRecord({ ...base, sources: [{ ...base.sources[0], source_uri: "file:///etc/passwd" }] }).reason, "SOURCE_URI_INVALID_0");
});

test("does not infer a project identity, claim truth, confidence, or source assessment", () => {
  const result = normalizeEvidenceRecord(base);
  assert.equal(result.valid, true);
  assert.equal(result.evidence.subject_ref, "project:example-protocol");
  assert.equal(result.evidence.verification_status, "unverified");
  assert.equal(result.evidence.source_trust, "unassessed");
  assert.equal(result.evidence.confidence, null);
  assert.equal(result.evidence.reviewer, null);
});
