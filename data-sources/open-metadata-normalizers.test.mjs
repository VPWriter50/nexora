import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeOpenAlexInstitution,
  normalizeOpenAlexWork,
  normalizeWikidataEntity,
} from "./open-metadata-normalizers.mjs";

const receivedAt = "2026-12-06T12:00:00.000Z";
const wikidata = {
  id: "Q12345", type: "item", ns: 0, lastrevid: 123456,
  modified: "2026-12-05T09:00:00Z",
  labels: { en: { language: "en", value: "Example Research Institute" } },
  descriptions: { en: { language: "en", value: "A synthetic research organization." } },
  aliases: { en: [{ language: "en", value: "ERI" }] },
  claims: {
    P31: [{ mainsnak: { snaktype: "value", datavalue: { value: { id: "Q43229" } } } }],
    P6782: [{ mainsnak: { snaktype: "value", datavalue: { value: "03yrm5c26" } } }],
  },
  sitelinks: {},
};
const work = {
  id: "https://openalex.org/W1234567890",
  title: "Synthetic study of open research infrastructure",
  type: "article",
  publication_year: 2025,
  doi: "https://doi.org/10.1234/example.2025.01",
  ids: { openalex: "https://openalex.org/W1234567890", doi: "https://doi.org/10.1234/example.2025.01" },
  updated_date: "2026-12-01",
  authorships_count: 1,
  is_authors_truncated: false,
  authorships: [{
    author: { id: "https://openalex.org/A1234567890", display_name: "Example Author", orcid: "https://orcid.org/0000-0000-0000-0000" },
    institutions: [{ id: "https://openalex.org/I1234567890", display_name: "Example University", country_code: "IN" }],
  }],
  abstract_inverted_index: { Synthetic: [0], abstract: [1] },
};
const institution = {
  id: "https://openalex.org/I1234567890",
  display_name: "Example University",
  country_code: "IN",
  type: "education",
  ror: "https://ror.org/03yrm5c26",
  ids: { openalex: "https://openalex.org/I1234567890", ror: "https://ror.org/03yrm5c26" },
  updated_date: "2026-12-02",
};

test("normalizes Wikidata Action API entity with CC0 namespace, aliases and selected identifiers", () => {
  const result = normalizeWikidataEntity({ entities: { Q12345: wikidata }, success: 1 }, { receivedAt });
  assert.equal(result.valid, true);
  assert.equal(result.record.name, "Example Research Institute");
  assert.deepEqual(result.record.names, ["Example Research Institute", "ERI"]);
  assert.equal(result.record.namespace, 0);
  assert.ok(result.record.identifiers.some(item => item.type === "wikidata_property:P6782" && item.value === "03yrm5c26"));
  assert.equal(result.record.statement_count, 2);
  assert.equal(result.record.entity_match_status, "unmatched");
  assert.equal(result.record.observed_at, "2026-12-05T09:00:00.000Z");
});

test("normalizes Wikidata REST entity and falls back to requested language when available", () => {
  const rest = { id: "Q12345", type: "item", labels: { fr: { value: "Institut exemple" } }, statements: {} };
  const result = normalizeWikidataEntity(rest, { receivedAt, language: "fr" });
  assert.equal(result.valid, true);
  assert.equal(result.record.name, "Institut exemple");
  assert.equal(result.record.source_schema, "wikibase-rest/entity/1");
  assert.equal(result.record.namespace, 0);
});

test("rejects Wikidata namespaces outside the reviewed CC0 structured-data scope", () => {
  assert.equal(normalizeWikidataEntity({ ...wikidata, ns: 1 }, { receivedAt }).reason, "WIKIDATA_NAMESPACE_NOT_COVERED");
  assert.equal(normalizeWikidataEntity({ ...wikidata, id: "bad" }, { receivedAt }).reason, "WIKIDATA_ID_INVALID");
});

test("normalizes OpenAlex work metadata, DOI and linked author/institution identifiers", () => {
  const result = normalizeOpenAlexWork(work, { receivedAt });
  assert.equal(result.valid, true);
  assert.equal(result.record.entity_type, "scholarly_work");
  assert.equal(result.record.publication_year, 2025);
  assert.ok(result.record.identifiers.some(item => item.type === "doi" && item.value === "10.1234/example.2025.01"));
  assert.equal(result.record.authors[0].name, "Example Author");
  assert.equal(result.record.authors[0].institutions[0].country_code, "IN");
  assert.deepEqual(result.record.institution_source_record_ids, ["https://openalex.org/I1234567890"]);
  assert.equal(Object.hasOwn(result.record, "abstract_inverted_index"), false);
  assert.equal(Object.hasOwn(result.record, "abstract"), false);
});

test("normalizes OpenAlex institution metadata and ROR cross-reference without auto-matching", () => {
  const result = normalizeOpenAlexInstitution(institution, { receivedAt });
  assert.equal(result.valid, true);
  assert.equal(result.record.country_code, "IN");
  assert.ok(result.record.identifiers.some(item => item.type === "ror" && item.value === "https://ror.org/03yrm5c26"));
  assert.equal(result.record.entity_match_status, "unmatched");
});

test("fails closed on malformed OpenAlex IDs, missing titles and invalid timestamps", () => {
  assert.equal(normalizeOpenAlexWork({ ...work, id: "https://openalex.org/I123" }, { receivedAt }).reason, "OPENALEX_WORK_ID_INVALID");
  assert.equal(normalizeOpenAlexWork({ ...work, title: "" }, { receivedAt }).reason, "OPENALEX_WORK_TITLE_MISSING");
  assert.equal(normalizeOpenAlexInstitution({ ...institution, id: "bad" }, { receivedAt }).reason, "OPENALEX_INSTITUTION_ID_INVALID");
  assert.equal(normalizeOpenAlexInstitution(institution, { receivedAt: "bad-date" }).reason, "RECEIVED_AT_INVALID");
});

test("does not merge Wikidata, OpenAlex and ROR records based on overlapping identifiers", () => {
  const w = normalizeWikidataEntity(wikidata, { receivedAt }).record;
  const o = normalizeOpenAlexInstitution(institution, { receivedAt }).record;
  assert.equal(w.entity_match_status, "unmatched");
  assert.equal(o.entity_match_status, "unmatched");
  assert.notEqual(w.source_record_id, o.source_record_id);
});
