/**
 * Provider-neutral Wikidata and OpenAlex metadata normalizers.
 *
 * Synthetic-fixture only. No network, credentials, database writes, full-text
 * extraction, or automatic entity matching. Only Wikidata structured-data
 * namespaces covered by the project's CC0 review are accepted.
 */
const WIKIDATA_ID = /^[QPLSE][1-9][0-9]*$/;
const OPENALEX_ID = /^https:\/\/openalex\.org\/[A-Z][0-9]+$/i;
const DOI = /^10\.\d{4,9}\/\S+$/i;
const WIKIDATA_SOURCE_URI = "https://www.wikidata.org/wiki/Special:EntityData/";
const OPENALEX_SOURCE_URI = "https://api.openalex.org/";
const WIKIDATA_CC0_NAMESPACES = new Set([0, 120, 146, 640]);
const WIKIDATA_IDENTIFIER_PROPERTIES = new Set([
  "P214", "P227", "P244", "P496", "P6782", "P1566", "P127", "P213",
]);

function fail(reason) {
  return { valid: false, reason, record: null };
}
function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function iso(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
function unique(values) {
  return [...new Set(values.filter(nonEmpty).map(value => value.trim()))];
}
function languageValue(map, language = "en") {
  if (!map || typeof map !== "object" || Array.isArray(map)) return null;
  return nonEmpty(map[language]?.value) ? map[language].value.trim()
    : nonEmpty(map.en?.value) ? map.en.value.trim()
    : Object.values(map).find(item => nonEmpty(item?.value))?.value?.trim() ?? null;
}
function wikidataId(value) {
  return typeof value === "string" && WIKIDATA_ID.test(value);
}
function openAlexId(value, prefix) {
  return typeof value === "string" && OPENALEX_ID.test(value) &&
    value.split("/").pop().toUpperCase().startsWith(prefix);
}
function wikidataClaims(entity) {
  return entity.claims ?? entity.statements ?? {};
}
function wikidataIdentifierValues(claims) {
  const identifiers = [];
  for (const [property, statements] of Object.entries(claims)) {
    if (!WIKIDATA_IDENTIFIER_PROPERTIES.has(property) || !Array.isArray(statements)) continue;
    for (const statement of statements) {
      const snak = statement?.mainsnak ?? statement?.value;
      const value = snak?.datavalue?.value;
      if (typeof value === "string" && value.trim()) {
        identifiers.push({ type: "wikidata_property:" + property, value: value.trim() });
      } else if (value && typeof value === "object" && nonEmpty(value.id)) {
        identifiers.push({ type: "wikidata_property:" + property, value: value.id });
      }
    }
  }
  return identifiers;
}

/** Accept one Wikidata Action API entity or one REST entity. */
export function normalizeWikidataEntity(input, {
  receivedAt = new Date(), language = "en",
} = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("WIKIDATA_ENTITY_REQUIRED");
  const entity = input.entities && typeof input.entities === "object"
    ? input.entities[Object.keys(input.entities)[0]] : input;
  if (!entity || typeof entity !== "object" || Array.isArray(entity)) return fail("WIKIDATA_ENTITY_REQUIRED");
  if (!wikidataId(entity.id)) return fail("WIKIDATA_ID_INVALID");
  const typeNamespaces = { item: 0, property: 120, lexeme: 146, "entity-schema": 640 };
  const namespace = Number.isInteger(entity.ns) ? entity.ns : typeNamespaces[entity.type];
  if (!WIKIDATA_CC0_NAMESPACES.has(namespace)) return fail("WIKIDATA_NAMESPACE_NOT_COVERED");
  const label = languageValue(entity.labels, language);
  if (!label) return fail("WIKIDATA_LABEL_MISSING");
  const received = iso(receivedAt);
  if (!received) return fail("RECEIVED_AT_INVALID");
  const claims = wikidataClaims(entity);
  const modified = iso(entity.modified);
  const aliases = Object.values(entity.aliases ?? {}).flatMap(items =>
    Array.isArray(items) ? items.map(item => item?.value) : []);
  const descriptions = Object.fromEntries(Object.entries(entity.descriptions ?? {})
    .filter(([, value]) => nonEmpty(value?.value))
    .map(([lang, value]) => [lang, value.value.trim()]));
  const propertyIds = Object.keys(claims).filter(key => /^P[1-9][0-9]*$/.test(key)).sort();
  const identifiers = [
    { type: "wikidata", value: entity.id },
    ...wikidataIdentifierValues(claims),
  ];
  return {
    valid: true,
    reason: "NORMALIZED",
    record: {
      entity_type: "wikidata_entity",
      source_id: "wikidata",
      source_record_id: entity.id,
      source_uri: WIKIDATA_SOURCE_URI + entity.id + ".json",
      source_schema: entity.claims ? "wikidata-action-api/entity/1" : "wikibase-rest/entity/1",
      namespace,
      wikidata_type: entity.type ?? null,
      name: label,
      names: unique([label, ...aliases]),
      descriptions,
      identifiers,
      statement_property_ids: propertyIds,
      statement_count: propertyIds.reduce((sum, key) => sum + (Array.isArray(claims[key]) ? claims[key].length : 0), 0),
      revision_id: Number.isSafeInteger(entity.lastrevid) ? entity.lastrevid : null,
      observed_at: modified ?? received,
      received_at: received,
      source_attribution: "Wikidata structured data in CC0-covered namespaces; CC0 1.0",
      entity_match_status: "unmatched",
    },
  };
}

function normalizeOpenAlexIds(ids, kind) {
  const result = [];
  if (!ids || typeof ids !== "object") return result;
  for (const [key, value] of Object.entries(ids)) {
    if (nonEmpty(value)) result.push({ type: "openalex_external:" + key, value: value.trim() });
  }
  if (kind === "work" && nonEmpty(ids.doi)) {
    const doi = ids.doi.replace(/^https?:\/\/doi\.org\//i, "");
    if (DOI.test(doi)) result.push({ type: "doi", value: doi.toLowerCase() });
  }
  return result;
}
function dehydratedRefs(values, prefix, type) {
  if (!Array.isArray(values)) return [];
  return values.filter(item => openAlexId(item?.id, prefix) && nonEmpty(item?.display_name))
    .map(item => ({
      type,
      source_record_id: item.id,
      name: item.display_name.trim(),
      country_code: nonEmpty(item.country_code) ? item.country_code.toUpperCase() : null,
    }));
}

/** Normalize OpenAlex work metadata; never copies abstracts or linked full text. */
export function normalizeOpenAlexWork(work, { receivedAt = new Date() } = {}) {
  if (!work || typeof work !== "object" || Array.isArray(work)) return fail("OPENALEX_WORK_REQUIRED");
  if (!openAlexId(work.id, "W")) return fail("OPENALEX_WORK_ID_INVALID");
  if (!nonEmpty(work.title)) return fail("OPENALEX_WORK_TITLE_MISSING");
  const received = iso(receivedAt);
  if (!received) return fail("RECEIVED_AT_INVALID");
  const authors = Array.isArray(work.authorships) ? work.authorships : [];
  const authorRefs = authors.filter(item => openAlexId(item?.author?.id, "A"))
    .map(item => ({
      source_record_id: item.author.id,
      name: nonEmpty(item.author.display_name) ? item.author.display_name.trim() : null,
      orcid: nonEmpty(item.author.orcid) ? item.author.orcid : null,
      institutions: dehydratedRefs(item.institutions, "I", "institution"),
    }));
  const institutions = unique(authorRefs.flatMap(author => author.institutions.map(item => item.source_record_id)));
  const doiRaw = work.doi ?? work.ids?.doi ?? null;
  const doi = nonEmpty(doiRaw) ? doiRaw.replace(/^https?:\/\/doi\.org\//i, "") : null;
  const identifiers = [{ type: "openalex_work", value: work.id }, ...normalizeOpenAlexIds(work.ids, "work")];
  if (doi && DOI.test(doi) && !identifiers.some(item => item.type === "doi")) {
    identifiers.push({ type: "doi", value: doi.toLowerCase() });
  }
  return {
    valid: true,
    reason: "NORMALIZED",
    record: {
      entity_type: "scholarly_work",
      source_id: "openalex",
      source_record_id: work.id,
      source_uri: OPENALEX_SOURCE_URI + "works/" + work.id.split("/").pop(),
      source_schema: "openalex/work/1",
      name: work.title.trim(),
      publication_year: Number.isInteger(work.publication_year) ? work.publication_year : null,
      work_type: nonEmpty(work.type) ? work.type : null,
      identifiers,
      authors: authorRefs,
      institution_source_record_ids: institutions,
      authorship_count_reported: Number.isSafeInteger(work.authorships_count) ? work.authorships_count : authorRefs.length,
      authorships_truncated: work.is_authors_truncated === true,
      observed_at: iso(work.updated_date) ?? received,
      received_at: received,
      source_attribution: "OpenAlex metadata; CC0 1.0. Linked works and full text retain their own licences.",
      entity_match_status: "unmatched",
    },
  };
}

/** Normalize an OpenAlex institution record independently of works/authors. */
export function normalizeOpenAlexInstitution(institution, { receivedAt = new Date() } = {}) {
  if (!institution || typeof institution !== "object" || Array.isArray(institution)) return fail("OPENALEX_INSTITUTION_REQUIRED");
  if (!openAlexId(institution.id, "I")) return fail("OPENALEX_INSTITUTION_ID_INVALID");
  if (!nonEmpty(institution.display_name)) return fail("OPENALEX_INSTITUTION_NAME_MISSING");
  const received = iso(receivedAt);
  if (!received) return fail("RECEIVED_AT_INVALID");
  const identifiers = [{ type: "openalex_institution", value: institution.id }, ...normalizeOpenAlexIds(institution.ids, "institution")];
  if (nonEmpty(institution.ror)) identifiers.push({ type: "ror", value: institution.ror });
  return {
    valid: true,
    reason: "NORMALIZED",
    record: {
      entity_type: "research_institution",
      source_id: "openalex",
      source_record_id: institution.id,
      source_uri: OPENALEX_SOURCE_URI + "institutions/" + institution.id.split("/").pop(),
      source_schema: "openalex/institution/1",
      name: institution.display_name.trim(),
      country_code: nonEmpty(institution.country_code) ? institution.country_code.toUpperCase() : null,
      institution_type: nonEmpty(institution.type) ? institution.type : null,
      identifiers,
      observed_at: iso(institution.updated_date) ?? received,
      received_at: received,
      source_attribution: "OpenAlex institution metadata; CC0 1.0",
      entity_match_status: "unmatched",
    },
  };
}
