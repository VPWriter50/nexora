/**
 * Provider-neutral organisation identity normalizers for open registries.
 *
 * Fixture-only: no network, credentials, database writes, or automatic entity
 * matching. ROR and GLEIF status vocabularies are preserved independently.
 */
const ROR_ID = /^https:\/\/ror\.org\/[0-9a-z]{9}$/i;
const LEI_ID = /^[0-9A-Z]{20}$/;
const ROR_SOURCE_URI = "https://ror.org/";
const GLEIF_SOURCE_URI = "https://www.gleif.org/en/lei-data/gleif-api/";

function fail(reason) {
  return { valid: false, reason, organization: null };
}
function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function uniqueStrings(values) {
  return [...new Set(values.filter(nonEmpty).map(value => value.trim()))];
}
function receivedTimestamp(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
function finish({ source, sourceRecordId, sourceUri, sourceSchema, name, names,
  countryCode, registryStatus, registryStatusType, website, domains,
  identifiers, observedAt, receivedAt, attribution }) {
  if (!nonEmpty(name)) return fail("ORGANIZATION_NAME_MISSING");
  const received = receivedTimestamp(receivedAt);
  if (!received) return fail("RECEIVED_AT_INVALID");
  return {
    valid: true,
    reason: "NORMALIZED",
    organization: {
      entity_type: "organization",
      source_id: source,
      source_record_id: sourceRecordId,
      source_uri: sourceUri,
      source_schema: sourceSchema,
      name: name.trim(),
      names: uniqueStrings([name, ...(names ?? [])]),
      country_code: nonEmpty(countryCode) ? countryCode.trim().toUpperCase() : null,
      registry_status: nonEmpty(registryStatus) ? registryStatus.trim() : null,
      registry_status_type: registryStatusType,
      website: nonEmpty(website) ? website.trim() : null,
      domains: uniqueStrings(domains ?? []).map(value => value.toLowerCase()),
      identifiers: identifiers.filter(item => nonEmpty(item.type) && nonEmpty(item.value)),
      observed_at: receivedTimestamp(observedAt) ?? received,
      received_at: received,
      source_attribution: attribution,
      entity_match_status: "unmatched",
    },
  };
}

/** Normalize one ROR Schema 2.1 organization record. */
export function normalizeRorOrganization(record, { receivedAt = new Date() } = {}) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return fail("ROR_RECORD_REQUIRED");
  if (!nonEmpty(record.id) || !ROR_ID.test(record.id)) return fail("ROR_ID_INVALID");
  if (!Array.isArray(record.names)) return fail("ROR_NAMES_INVALID");
  const display = record.names.find(item => Array.isArray(item?.types) && item.types.includes("ror_display"));
  const primary = display?.value ?? record.names.find(item => nonEmpty(item?.value))?.value;
  if (!nonEmpty(primary)) return fail("ORGANIZATION_NAME_MISSING");
  const country = record.locations?.find(item => nonEmpty(item?.geonames_details?.country_code))
    ?.geonames_details?.country_code;
  const website = record.links?.find(item => item?.type === "website" && nonEmpty(item?.value))?.value;
  const lastModified = record.admin?.last_modified?.date;
  const observedAt = nonEmpty(lastModified) && !Number.isNaN(Date.parse(lastModified))
    ? new Date(lastModified).toISOString() : receivedAt;
  const wikidata = record.external_ids?.find(item => item?.type === "wikidata")
    ?.all?.filter(nonEmpty) ?? [];
  return finish({
    source: "ror",
    sourceRecordId: record.id.toLowerCase(),
    sourceUri: record.id,
    sourceSchema: "ror/2.1",
    name: primary,
    names: record.names.map(item => item?.value),
    countryCode: country,
    registryStatus: record.status,
    registryStatusType: "ror_status",
    website,
    domains: record.domains,
    identifiers: [
      { type: "ror", value: record.id.toLowerCase() },
      ...wikidata.map(value => ({ type: "wikidata", value })),
    ],
    observedAt,
    receivedAt,
    attribution: "ROR identifiers and metadata; CC0 1.0",
  });
}

/** Normalize one GLEIF LEI Records JSON:API resource or data envelope. */
export function normalizeGleifLeiRecord(input, { receivedAt = new Date() } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return fail("GLEIF_RECORD_REQUIRED");
  const resource = input.data && !Array.isArray(input.data) ? input.data : input;
  const attributes = resource.attributes;
  if (!attributes || typeof attributes !== "object") return fail("GLEIF_ATTRIBUTES_REQUIRED");
  const lei = resource.id ?? attributes.lei;
  if (!nonEmpty(lei) || !LEI_ID.test(lei)) return fail("LEI_INVALID");
  const entity = attributes.entity ?? {};
  const name = entity.legalName?.name;
  if (!nonEmpty(name)) return fail("ORGANIZATION_NAME_MISSING");
  const legalAddress = entity.legalAddress ?? {};
  const registration = attributes.registration ?? {};
  const otherNames = [
    ...(Array.isArray(entity.otherNames) ? entity.otherNames.map(item => item?.name) : []),
    ...(Array.isArray(entity.transliteratedOtherNames) ? entity.transliteratedOtherNames.map(item => item?.name) : []),
  ];
  const lastUpdate = registration.lastUpdateDate;
  const observedAt = nonEmpty(lastUpdate) && !Number.isNaN(Date.parse(lastUpdate))
    ? new Date(lastUpdate).toISOString() : receivedAt;
  return finish({
    source: "gleif",
    sourceRecordId: lei,
    sourceUri: GLEIF_SOURCE_URI,
    sourceSchema: "gleif-lei-jsonapi/1.0",
    name,
    names: otherNames,
    countryCode: legalAddress.country,
    registryStatus: registration.status,
    registryStatusType: "gleif_registration_status",
    website: null,
    domains: [],
    identifiers: [{ type: "lei", value: lei }],
    observedAt,
    receivedAt,
    attribution: "GLEIF LEI reference data; CC0 1.0",
  });
}
