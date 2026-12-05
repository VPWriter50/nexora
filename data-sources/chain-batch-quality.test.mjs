import test from "node:test";
import assert from "node:assert/strict";
import { assessChainBatch } from "./chain-batch-quality.mjs";

const now = new Date("2026-12-05T12:00:00.000Z");
const row = (height, id, observed = "2026-12-05T11:00:00.000Z") => ({
  chain_id: "bip122:000000000019d6689c085ae165831e93",
  entity_type: "block",
  source_id: "aws_public_blockchain_data",
  source_record_id: id,
  block_number: String(height),
  observed_at: observed,
});

test("passes ordered unique fresh observations without assuming contiguous sampling", () => {
  const r = assessChainBatch([row(100, "a"), row(102, "b")], { now });
  assert.equal(r.valid, true);
  assert.deepEqual(r.issues, []);
  assert.equal(r.summary.total, 2);
});

test("detects duplicate source IDs, missing timestamps and stale/future observations", () => {
  const r = assessChainBatch([
    row(100, "same"),
    row(101, "same"),
    row(102, "missing", ""),
    row(103, "stale", "2026-12-01T00:00:00Z"),
    row(104, "future", "2026-12-06T00:00:00Z"),
  ], { now });
  assert.ok(r.issues.includes("DUPLICATE_SOURCE_RECORD_IDS"));
  assert.ok(r.issues.includes("MISSING_OR_INVALID_OBSERVATION_TIMESTAMPS"));
  assert.ok(r.issues.includes("STALE_OBSERVATIONS"));
  assert.ok(r.issues.includes("FUTURE_OBSERVATIONS"));
});

test("detects non-monotonic block heights in source order", () => {
  const r = assessChainBatch([row(100, "a"), row(99, "b")], { now });
  assert.ok(r.issues.includes("NON_MONOTONIC_BLOCK_HEIGHTS"));
});

test("ignores non-block observations when checking block continuity", () => {\n  const mixed = [row(100, "block-a"), { ...row(100, "tx-a"), entity_type: "transaction" }, row(101, "block-b")];\n  assert.equal(assessChainBatch(mixed, { now }).valid, true);\n});\n\ntest("detects block gaps only when the caller explicitly expects contiguous heights", () => {
  const sample = [row(100, "a"), row(103, "b")];
  assert.equal(assessChainBatch(sample, { now }).valid, true);
  const strict = assessChainBatch(sample, { now, expectContiguousBlocks: true });
  assert.ok(strict.issues.includes("BLOCK_HEIGHT_GAPS"));
  assert.equal(strict.summary.block_gaps[0].missing_blocks, "2");
});

test("rejects invalid batch and quality options", () => {
  assert.equal(assessChainBatch(null).issues[0], "OBSERVATION_ARRAY_REQUIRED");
  assert.equal(assessChainBatch([], { now, maxAgeMs: -1 }).issues[0], "QUALITY_OPTIONS_INVALID");
});
