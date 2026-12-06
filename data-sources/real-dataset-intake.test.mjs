import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { validateRealDatasetIntake } from "./real-dataset-intake.mjs";

const payload = JSON.stringify([
  { id: "row-1", observed_at: "2026-12-05T10:00:00.000Z", value: "123" },
  { id: "row-2", observed_at: "2026-12-05T10:01:00.000Z", value: "456" },
]);
const permission = (overrides = {}) => ({
  permission_id: "permission-1", source_id: "source-1", status: "approved",
  evidence_url: "https://provider.example/terms",
  valid_from: "2026-12-01T00:00:00.000Z", valid_until: "2027-01-01T00:00:00.000Z",
  rights: { query: true, derived_analytics: true }, ...overrides,
});
const manifest = (text = payload, overrides = {}) => ({
  source_id: "source-1", dataset_id: "dataset-1",
  source_uri: "https://provider.example/dataset.json",
  permission_record_id: "permission-1", schema_version: "1.0.0",
  retrieved_at: "2026-12-05T10:02:00.000Z",
  sha256: createHash("sha256").update(text).digest("hex"),
  row_count: 2, format: "json-array", ...overrides,
});
const now = new Date("2026-12-05T10:03:00.000Z");

test("denies missing permission before validating a payload", () => {
  const r = validateRealDatasetIntake({ manifest: manifest(), payload, now });
  assert.equal(r.eligible, false);
  assert.equal(r.reason, "PERMISSION_RECORD_ID_MISMATCH");
});
test("validates checksum, row count, schema metadata and permission", () => {
  const r = validateRealDatasetIntake({
    manifest: manifest(), permission: permission(), payload, now,
    recordIdField: "id", observedAtField: "observed_at", maxAgeMs: 5 * 60_000,
  });
  assert.equal(r.eligible, true);
  assert.equal(r.counts.rows, 2);
  assert.equal(r.checksum.expected, r.checksum.actual);
  assert.equal(r.publishable, false);
  assert.equal(r.side_effects.database_writes, 0);
});
test("denies source mismatch, expired permission and missing processing rights", () => {
  assert.equal(validateRealDatasetIntake({
    manifest: manifest(), permission: permission({ source_id: "other" }), payload, now,
  }).reason, "SOURCE_ID_MISMATCH");
  assert.equal(validateRealDatasetIntake({
    manifest: manifest(), permission: permission({ valid_until: "2026-12-05T10:00:00.000Z" }), payload, now,
  }).reason, "PERMISSION_EXPIRED");
  assert.equal(validateRealDatasetIntake({
    manifest: manifest(), permission: permission({ rights: { query: true } }), payload, now,
  }).reason, "OPERATION_NOT_AUTHORISED");
});
test("detects checksum and row-count mismatch", () => {
  assert.equal(validateRealDatasetIntake({
    manifest: manifest(payload, { sha256: "0".repeat(64) }), permission: permission(), payload, now,
  }).reason, "PAYLOAD_CHECKSUM_MISMATCH");
  assert.equal(validateRealDatasetIntake({
    manifest: manifest(payload, { row_count: 3 }), permission: permission(), payload, now,
  }).reason, "ROW_COUNT_MISMATCH");
});
test("detects duplicate identities and stale or invalid timestamps", () => {
  const rows = [
    { id: "same", observed_at: "2026-12-04T00:00:00.000Z" },
    { id: "same", observed_at: "not-a-date" },
  ];
  const text = JSON.stringify(rows);
  const r = validateRealDatasetIntake({
    manifest: manifest(text), permission: permission(), payload: text, now,
    recordIdField: "id", observedAtField: "observed_at", maxAgeMs: 60_000,
  });
  assert.equal(r.eligible, false);
  assert.equal(r.counts.duplicate_ids, 1);
  assert.equal(r.counts.invalid_timestamps, 1);
  assert.equal(r.counts.stale_rows, 1);
});
test("supports NDJSON and rejects malformed or non-object records", () => {
  const text = '{"id":"one"}\n{"id":"two"}\n';
  const r = validateRealDatasetIntake({
    manifest: manifest(text, { format: "ndjson", row_count: 2 }),
    permission: permission(), payload: text, now,
  });
  assert.equal(r.eligible, true);
  assert.equal(r.counts.rows, 2);
  const malformed = "{bad json}";
  assert.equal(validateRealDatasetIntake({
    manifest: manifest(malformed, { format: "ndjson", row_count: 1 }),
    permission: permission(), payload: malformed, now,
  }).reason, "PAYLOAD_PARSE_FAILED");
});
test("never returns source rows or upgrades validation into publishing permission", () => {
  const r = validateRealDatasetIntake({
    manifest: manifest(), permission: permission(), payload, now,
  });
  assert.equal("rows" in r, false);
  assert.equal(r.rights_state, "withheld_pending_rights_review");
  assert.equal(r.publishable, false);
  assert.deepEqual(r.side_effects, { network_requests: 0, database_writes: 0, provider_activation: false });
});
