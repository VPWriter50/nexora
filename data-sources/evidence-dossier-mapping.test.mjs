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
  const types = ["project", "organization", "founder", "funding_round", "ecosystem", "investor"];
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

test("accepts investor targets and investor-specific relationship semantics", () => {
  const result = normalizeEvidenceDossierMappings({
    ...base,
    links: [
      {
        target_entity_type: "investor",
        target_entity_id: "investor-uuid-001",
        relation_type: "backed_by",
        mapping_method: "explicit_identifier",
      },
      {
        target_entity_type: "funding_round",
        target_entity_id: "round-uuid-001",
        relation_type: "investor_in",
        mapping_method: "manual_review",
      },
    ],
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.mappings.map(item => item.target_entity_type), ["investor", "funding_round"]);
});

test("enforces the complete directional relation-to-target matrix", () => {
  const allowed = {
    about: ["project", "organization", "founder", "funding_round", "ecosystem", "investor"],
    mentions: ["project", "organization", "founder", "funding_round", "ecosystem", "investor"],
    related_to: ["project", "organization", "founder", "funding_round", "ecosystem", "investor"],
    founded_by: ["founder"],
    founder_of: ["project", "organization"],
    backed_by: ["investor", "organization"],
    investor_in: ["project", "organization", "funding_round"],
    issued_by: ["organization"],
    raised_in: ["funding_round"],
    member_of: ["ecosystem"],
    operates_in: ["ecosystem"],
  };
  for (const [relation, targets] of Object.entries(allowed)) {
    for (const target of targets) {
      const result = normalizeEvidenceDossierMappings({
        ...base,
        links: [{
          target_entity_type: target,
          target_entity_id: "target-" + relation + "-" + target,
          relation_type: relation,
          mapping_method: "manual_review",
        }],
      });
      assert.equal(result.valid, true, relation + " -> " + target);
    }
  }
  assert.equal(Object.keys(allowed).length, 11);
});

test("rejects semantically invalid relation-to-target combinations", () => {
  const invalid = [
    ["project", "founded_by"],
    ["founder", "founder_of"],
    ["project", "backed_by"],
    ["investor", "investor_in"],
    ["founder", "issued_by"],
    ["ecosystem", "raised_in"],
    ["organization", "member_of"],
    ["investor", "operates_in"],
  ];
  for (const [target_entity_type, relation_type] of invalid) {
    const result = normalizeEvidenceDossierMappings({
      ...base,
      links: [{
        target_entity_type,
        target_entity_id: "invalid-pair",
        relation_type,
        mapping_method: "manual_review",
      }],
    });
    assert.equal(result.valid, false, relation_type + " -> " + target_entity_type);
    assert.equal(result.reason, "RELATION_TARGET_COMBINATION_INVALID_0");
  }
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
