import test from "node:test";
import assert from "node:assert/strict";
import { normalizeGleifLeiRecord, normalizeRorOrganization } from "./organization-identity-normalizer.mjs";

const receivedAt = "2026-12-06T12:00:00.000Z";
const ror = {
  id: "https://ror.org/03yrm5c26",
  names: [
    { value: "Example Research Institute", types: ["ror_display", "label"] },
    { value: "ERI", types: ["acronym"] },
  ],
  status: "active",
  types: ["education", "funder"],
  domains: ["example.edu"],
  links: [{ type: "website", value: "https://example.edu" }],
  external_ids: [{ type: "wikidata", all: ["Q123456"] }],
  locations: [{ geonames_details: { country_code: "IN" } }],
  admin: { last_modified: { date: "2026-11-30" } },
};
const gleif = {
  data: {
    id: "506700GE1G29325QX363",
    type: "lei-records",
    attributes: {
      entity: {
        legalName: { name: "Example Holdings Private Limited" },
        otherNames: [{ name: "Example Holdings" }],
        legalAddress: { country: "IN" },
      },
      registration: { status: "ISSUED", lastUpdateDate: "2026-12-01T00:00:00Z" },
    },
  },
};

test("normalizes ROR Schema 2.1 into a provenance-preserving organization record", () => {
  const result = normalizeRorOrganization(ror, { receivedAt });
  assert.equal(result.valid, true);
  assert.equal(result.organization.name, "Example Research Institute");
  assert.deepEqual(result.organization.names, ["Example Research Institute", "ERI"]);
  assert.equal(result.organization.country_code, "IN");
  assert.equal(result.organization.registry_status, "active");
  assert.equal(result.organization.registry_status_type, "ror_status");
  assert.deepEqual(result.organization.domains, ["example.edu"]);
  assert.equal(result.organization.identifiers[1].value, "Q123456");
  assert.equal(result.organization.entity_match_status, "unmatched");
  assert.equal(result.organization.observed_at, "2026-11-30T00:00:00.000Z");
});

test("normalizes GLEIF JSON:API resource while preserving its distinct registration status", () => {
  const result = normalizeGleifLeiRecord(gleif, { receivedAt });
  assert.equal(result.valid, true);
  assert.equal(result.organization.name, "Example Holdings Private Limited");
  assert.deepEqual(result.organization.names, ["Example Holdings Private Limited", "Example Holdings"]);
  assert.equal(result.organization.country_code, "IN");
  assert.equal(result.organization.registry_status, "ISSUED");
  assert.equal(result.organization.registry_status_type, "gleif_registration_status");
  assert.deepEqual(result.organization.identifiers, [{ type: "lei", value: "506700GE1G29325QX363" }]);
});

test("accepts a direct GLEIF resource as well as a data envelope", () => {
  const result = normalizeGleifLeiRecord(gleif.data, { receivedAt });
  assert.equal(result.valid, true);
  assert.equal(result.organization.source_record_id, "506700GE1G29325QX363");
});

test("fails closed for malformed identifiers, missing names and invalid receipt times", () => {
  assert.equal(normalizeRorOrganization({ ...ror, id: "https://ror.org/not-valid" }, { receivedAt }).reason, "ROR_ID_INVALID");
  assert.equal(normalizeRorOrganization({ ...ror, names: [] }, { receivedAt }).reason, "ORGANIZATION_NAME_MISSING");
  assert.equal(normalizeGleifLeiRecord({ ...gleif, data: { ...gleif.data, id: "bad" } }, { receivedAt }).reason, "LEI_INVALID");
  assert.equal(normalizeGleifLeiRecord({ data: { id: "506700GE1G29325QX363", attributes: {} } }, { receivedAt }).reason, "ORGANIZATION_NAME_MISSING");
  assert.equal(normalizeRorOrganization(ror, { receivedAt: "not-a-date" }).reason, "RECEIVED_AT_INVALID");
});

test("does not merge ROR and GLEIF records or infer identity matches", () => {
  const r = normalizeRorOrganization(ror, { receivedAt }).organization;
  const g = normalizeGleifLeiRecord(gleif, { receivedAt }).organization;
  assert.equal(r.entity_match_status, "unmatched");
  assert.equal(g.entity_match_status, "unmatched");
  assert.notEqual(r.source_record_id, g.source_record_id);
  assert.equal(Object.hasOwn(r, "lei"), false);
  assert.equal(Object.hasOwn(g, "ror_id"), false);
});
