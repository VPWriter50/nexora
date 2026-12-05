import test from "node:test";
import assert from "node:assert/strict";
import { reconcileOfflineDataset } from "./offline-dataset-reconciliation.mjs";

const observation = (overrides = {}) => ({
  chain_id: "eip155:1", entity_type: "block", source_id: "source-a",
  source_record_id: "eth:blocks:0xabc", schema_version: "1.0.0",
  block_number: "100", block_hash: "0xabc", observed_at: "2026-12-05T10:00:00.000Z",
  addresses: [], ...overrides,
});
const batch = (batchId, sourceId, rows, overrides = {}) => ({
  batch_id: batchId, source_id: sourceId, chain: "ethereum", valid: true,
  counts: { input_rows: rows.length, mapped_rows: rows.length, rejected_rows: 0 },
  rights_state: "withheld_pending_rights_review",
  observations: rows.map((row) => ({ ...row, source_id: sourceId })), ...overrides,
});

test("rejects missing dataset identity and empty batches", () => {
  assert.equal(reconcileOfflineDataset({ batches: [] }).reason, "DATASET_ID_REQUIRED");
  assert.equal(reconcileOfflineDataset({ datasetId: "d1", batches: [] }).reason, "NON_EMPTY_BATCHES_REQUIRED");
});
test("is deterministic and never releases data even when structure is clean", () => {
  const input = { datasetId: "d1", batches: [batch("b1", "source-a", [observation()])] };
  const a = reconcileOfflineDataset(input), b = reconcileOfflineDataset(input);
  assert.deepEqual(a, b);
  assert.equal(a.valid, false);
  assert.ok(a.issues.includes("SOURCE_RIGHTS_NOT_APPROVED"));
  assert.equal(a.publishable, false);
  assert.equal(a.side_effects.database_writes, 0);
});
test("detects repeated source record IDs across batches", () => {
  const r = reconcileOfflineDataset({ datasetId: "d2", batches: [
    batch("b1", "source-a", [observation()]), batch("b2", "source-a", [observation()]),
  ] });
  assert.equal(r.counts.duplicate_source_records, 1);
  assert.ok(r.issues.includes("DUPLICATE_SOURCE_RECORDS"));
});
test("detects cross-source canonical duplicates and conflicting block hashes", () => {
  const r = reconcileOfflineDataset({ datasetId: "d3", batches: [
    batch("b1", "source-a", [observation()]),
    batch("b2", "source-b", [observation({ source_record_id: "other", block_hash: "0xDIFFERENT" })]),
  ] });
  assert.equal(r.counts.duplicate_canonical_records, 1);
  assert.equal(r.counts.cross_source_conflicts, 1);
  assert.ok(r.issues.includes("CROSS_SOURCE_CONFLICTS"));
});
test("flags mixed and unexpected schema versions", () => {
  const r = reconcileOfflineDataset({ datasetId: "d4", expectedSchemaVersion: "1.0.0", batches: [
    batch("b1", "source-a", [
      observation(), observation({ source_record_id: "second", schema_version: "2.0.0", block_number: "101", block_hash: "0xdef" }),
    ]),
  ] });
  assert.ok(r.issues.includes("SCHEMA_VERSION_MISMATCH"));
  assert.ok(r.schema_mismatches.length >= 1);
});
test("rejects malformed and duplicate batch IDs while retaining diagnostics", () => {
  const good = batch("same", "source-a", [observation()]);
  const r = reconcileOfflineDataset({ datasetId: "d5", batches: [good, good, { batch_id: "bad", observations: [] }] });
  assert.equal(r.counts.invalid_batches_or_observations, 2);
  assert.ok(r.issues.includes("INVALID_BATCHES_OR_OBSERVATIONS"));
});
test("does not infer source rights or enable side effects", () => {
  const r = reconcileOfflineDataset({ datasetId: "d6", batches: [
    batch("b1", "source-a", [observation()], { rights_state: "approved" }),
  ] });
  assert.equal(r.rights_state, "withheld_pending_rights_review");
  assert.equal(r.publishable, false);
  assert.deepEqual(r.side_effects, { network_requests: 0, database_writes: 0, provider_activation: false });
});
