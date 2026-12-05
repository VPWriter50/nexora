/**
 * Permission-gated local intake validator for real JSON/NDJSON dataset exports.
 *
 * No network access, provider activation, persistence, publishing or rights inference.
 * Parquet and other binary formats require a separately reviewed parser/adapter.
 */
import { createHash } from "node:crypto";
import { evaluateSourceWorkflow } from "./permission-gate.mjs";

const nonEmpty = (v) => typeof v === "string" && v.trim().length > 0;
const sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");

function parseRows(payload, format) {
  if (format === "json-array") {
    const value = JSON.parse(payload);
    if (!Array.isArray(value)) throw new Error("JSON_ROOT_MUST_BE_ARRAY");
    return value;
  }
  if (format === "ndjson") {
    return payload.split(/\r?\n/).filter((line) => line.trim()).map((line) => JSON.parse(line));
  }
  throw new Error("FORMAT_UNSUPPORTED");
}

/**
 * Validate a locally supplied data export against a source-specific permission
 * record and immutable manifest. The payload is never returned or persisted.
 */
export function validateRealDatasetIntake({
  manifest,
  permission,
  payload,
  now = new Date(),
  recordIdField = null,
  observedAtField = null,
  maxAgeMs = null,
} = {}) {
  const withheld = (reason, details = {}) => ({
    eligible: false,
    state: "withheld",
    reason,
    ...details,
    rights_state: "withheld_pending_rights_review",
    publishable: false,
    side_effects: { network_requests: 0, database_writes: 0, provider_activation: false },
  });

  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return withheld("MANIFEST_REQUIRED");
  }
  const required = ["source_id", "dataset_id", "source_uri", "permission_record_id",
    "schema_version", "retrieved_at", "sha256", "row_count", "format"];
  const missing = required.filter((key) => manifest[key] === undefined || manifest[key] === null ||
    (typeof manifest[key] === "string" && !manifest[key].trim()));
  if (missing.length) return withheld("MANIFEST_FIELDS_MISSING", { missing });
  if (!/^https:\/\//i.test(manifest.source_uri)) return withheld("SOURCE_URI_MUST_BE_HTTPS");
  if (!Number.isSafeInteger(manifest.row_count) || manifest.row_count < 1) {
    return withheld("EXPECTED_ROW_COUNT_INVALID");
  }
  if (!/^[a-f0-9]{64}$/i.test(manifest.sha256)) return withheld("EXPECTED_SHA256_INVALID");
  if (!["json-array", "ndjson"].includes(manifest.format)) return withheld("FORMAT_UNSUPPORTED");
  if (!nonEmpty(manifest.schema_version)) return withheld("SCHEMA_VERSION_REQUIRED");
  if (!Number.isFinite(Date.parse(manifest.retrieved_at))) return withheld("RETRIEVED_AT_INVALID");
  if (typeof payload !== "string" || payload.length === 0) return withheld("PAYLOAD_REQUIRED");

  if (!permission || permission.permission_id !== manifest.permission_record_id) {
    return withheld("PERMISSION_RECORD_ID_MISMATCH");
  }
  const rights = evaluateSourceWorkflow({
    sourceId: manifest.source_id,
    operations: ["query", "derived_analytics"],
    permission,
    now,
  });
  if (!rights.allowed) {
    return withheld(rights.reason, { permission_checks: rights.checks });
  }

  const actualHash = sha256(payload);
  if (actualHash.toLowerCase() !== manifest.sha256.toLowerCase()) {
    return withheld("PAYLOAD_CHECKSUM_MISMATCH", {
      expected_sha256: manifest.sha256.toLowerCase(),
      actual_sha256: actualHash,
    });
  }

  let rows;
  try {
    rows = parseRows(payload, manifest.format);
  } catch (error) {
    return withheld(error.message === "FORMAT_UNSUPPORTED" ? error.message : "PAYLOAD_PARSE_FAILED");
  }
  if (rows.length !== manifest.row_count) {
    return withheld("ROW_COUNT_MISMATCH", { expected_rows: manifest.row_count, actual_rows: rows.length });
  }
  if (rows.some((row) => !row || typeof row !== "object" || Array.isArray(row))) {
    return withheld("ROW_SHAPE_INVALID");
  }

  let duplicateIds = 0;
  if (recordIdField !== null) {
    if (!nonEmpty(recordIdField)) return withheld("RECORD_ID_FIELD_INVALID");
    const seen = new Set();
    for (const row of rows) {
      const id = row[recordIdField];
      if (!nonEmpty(id)) return withheld("RECORD_ID_MISSING", { record_id_field: recordIdField });
      if (seen.has(id)) duplicateIds++;
      seen.add(id);
    }
  }

  let invalidTimestamps = 0, staleRows = 0;
  if (observedAtField !== null) {
    if (!nonEmpty(observedAtField)) return withheld("OBSERVED_AT_FIELD_INVALID");
    const current = now instanceof Date ? now.getTime() : Date.parse(now);
    if (!Number.isFinite(current)) return withheld("CURRENT_TIME_INVALID");
    for (const row of rows) {
      const timestamp = Date.parse(row[observedAtField]);
      if (!Number.isFinite(timestamp)) invalidTimestamps++;
      else if (maxAgeMs !== null && current - timestamp > maxAgeMs) staleRows++;
    }
  }

  const issues = [];
  if (duplicateIds) issues.push("DUPLICATE_RECORD_IDENTITIES");
  if (invalidTimestamps) issues.push("INVALID_OBSERVATION_TIMESTAMPS");
  if (staleRows) issues.push("STALE_OBSERVATIONS");
  const eligible = issues.length === 0;
  return {
    eligible,
    state: eligible ? "validated_local_export" : "review_required",
    reason: eligible ? "LOCAL_EXPORT_VALIDATED_NOT_RELEASED" : "DATASET_QUALITY_REQUIRES_REVIEW",
    source_id: manifest.source_id,
    dataset_id: manifest.dataset_id,
    schema_version: manifest.schema_version,
    source_uri: manifest.source_uri,
    permission_record_id: manifest.permission_record_id,
    retrieved_at: manifest.retrieved_at,
    checksum: { algorithm: "sha256", expected: manifest.sha256.toLowerCase(), actual: actualHash },
    counts: { rows: rows.length, duplicate_ids: duplicateIds, invalid_timestamps: invalidTimestamps, stale_rows: staleRows },
    issues,
    rights_state: "withheld_pending_rights_review",
    publishable: false,
    side_effects: { network_requests: 0, database_writes: 0, provider_activation: false },
  };
}
