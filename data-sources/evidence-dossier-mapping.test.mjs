import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEvidenceDossierMappings } from "./evidence-dossier-mapping.mjs";

const evidence = {
  evidence_type: "claim_evidence",
  claim_id: "claim:funding:001",
  subject_ref: "project:example-protocol",
  verification_status: "pending",
  confidence: 0.4,
  sources: [
    { source_id: "official_site", source_record_id: "announcement-001" },
    { source_id: "openalex", source_record_id: "https://openalex.org/W1234567890" },
  ],
};
const base = {
  evidence_ref: "evidence:funding:001",
  evidence,
  created_at: "2026-12-06T12:00:00Z",
  links: [{
    target_entity_type: "project",
    target_entity_id: "project-uuid-001",
    target_label: "Example Protocol",
    relation_type: "about",
    mapping_method: "explicit_identifier",
    supporting_source_record_ids: ["announcement-001"],
  }],
};

test("normalizes explicit project dossier link with conservative proposed status", () => {
  const result = normalizeEvidenceDossierMappings(base);
  assert.equal(result.valid, true);
  assert.equal(result.mappings.length, 1);
  assert.equal(result.mappings[0].mapping_status, "proposed");
  assert.equal(result.mappings[0].target_entity_type, "project");
  assert.equal(result.mappings[0].supporting_source_record_ids[0], "announcement-001");
  assert.equal(result.mappings[0].mapping_semantics.mapping_status_is_not_claim_verification, true);
});

test("supports the dossier entity types without assuming their identifiers share a format", () => {
  const types = ["project", "organization", "founder", "funding_round", "ecosystem"];
  const result = normalizeEvidenceDossierMappings({
    ...base,
    links: types.map((type, index) => ({
      target_entity_type: type,
      target_entity_id: "opaque-stable-id-" + index,
      relation_type: "related_to",
      mapping_method: "manual_review",
    })),
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.mappings.map(item => item.target_entity_type), types);
});

test("preserves explicit reviewed approval and rejection with reviewer audit metadata", () => {
  const reviewer = { id: "reviewer-01", role: "research_editor", reviewed_at: "2026-12-06T11:30:00Z" };
  const result = normalizeEvidenceDossierMappings({
    ...base,
    links: [
      { ...base.links[0], mapping_status: "approved", reviewer },
      {
        target_entity_type: "organization",
        target_entity_id: "org-uuid-002",
        relation_type: "backed_by",
        mapping_method: "manual_review",
        mapping_status: "rejected",
        reviewer,
        mapping_note: "Name similarity was insufficient; relationship not established.",
      },
    ],
  });
  assert.equal(result.valid, true);
  assert.equal(result.mappings[0].mapping_status, "approved");
  assert.equal(result.mappings[0].reviewer.id, "reviewer-01");
  assert.equal(result.mappings[1].mapping_status, "rejected");
});

test("does not approve links or alter claim verification based on evidence status or source count", () => {
  const result = normalizeEvidenceDossierMappings({
    ...base,
    evidence: { ...evidence, verification_status: "verified", sources: [...evidence.sources, ...evidence.sources] },
  });
  assert.equal(result.valid, true);
  assert.equal(result.mappings[0].mapping_status, "proposed");
  assert.equal(result.mappings[0].mapping_semantics.mapping_status_is_not_claim_verification, true);
});

test("rejects missing evidence, invalid target types, relation types and methods", () => {
  assert.equal(normalizeEvidenceDossierMappings(null).reason, "MAPPING_INPUT_REQUIRED");
  assert.equal(normalizeEvidenceDossierMappings({ ...base, evidence: null }).reason, "NORMALIZED_EVIDENCE_REQUIRED");
  assert.equal(normalizeEvidenceDossierMappings({ ...base, links: [{ ...base.links[0], target_entity_type: "token" }] }).reason, "TARGET_ENTITY_TYPE_INVALID_0");
  assert.equal(normalizeEvidenceDossierMappings({ ...base, links: [{ ...base.links[0], relation_type: "owns" }] }).reason, "RELATION_TYPE_INVALID_0");
  assert.equal(normalizeEvidenceDossierMappings({ ...base, links: [{ ...base.links[0], mapping_method: "fuzzy_auto" }] }).reason, "MAPPING_METHOD_INVALID_0");
});

test("requires an explicit reviewer and timestamp for approved or rejected decisions", () => {
  assert.equal(normalizeEvidenceDossierMappings({
    ...base, links: [{ ...base.links[0], mapping_status: "approved" }],
  }).reason, "MAPPING_DECISION_REQUIRES_REVIEWER_0");
  assert.equal(normalizeEvidenceDossierMappings({
    ...base, links: [{ ...base.links[0], mapping_status: "rejected", reviewer: { id: "r1" } }],
  }).reason, "MAPPING_REVIEWER_INVALID_0");
});

test("rejects orphaned supporting source references and duplicate dossier links", () => {
  assert.equal(normalizeEvidenceDossierMappings({
    ...base, links: [{ ...base.links[0], supporting_source_record_ids: ["not-attached"] }],
  }).reason, "SUPPORTING_SOURCE_NOT_ATTACHED_0");
  assert.equal(normalizeEvidenceDossierMappings({
    ...base, links: [base.links[0], base.links[0]],
  }).reason, "DUPLICATE_MAPPING_1");
});

test("rejects malformed evidence source references and timestamps", () => {
  assert.equal(normalizeEvidenceDossierMappings({
    ...base, evidence: { ...evidence, sources: [{ source_id: "", source_record_id: "x" }] },
  }).reason, "EVIDENCE_SOURCE_REFERENCE_INVALID");
  assert.equal(normalizeEvidenceDossierMappings({ ...base, created_at: "not-a-date" }).reason, "MAPPING_CREATED_AT_INVALID");
});
