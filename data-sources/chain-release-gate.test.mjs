import test from "node:test";
import assert from "node:assert/strict";
import { assessChainRelease } from "./chain-release-gate.mjs";

const now = new Date("2026-12-05T12:00:00.000Z");
const permission = {
  source_id: "aws_public_blockchain_data",
  permission_id: "perm-aws-btc-001",
  status: "approved",
  evidence_url: "https://example.org/permission",
  valid_from: "2026-01-01T00:00:00.000Z",
  valid_until: "2027-01-01T00:00:00.000Z",
  rights: {
    query: true,
    persist: true,
    historical_storage: true,
    public_display: true,
    commercial_use: true,
    redistribution: true,
    derived_analytics: true,
    ai_processing: true,
  },
};
const operations = ["query", "persist", "public_display", "commercial_use"];
const observation = {
  chain_id: "bip122:000000000019d6689c085ae165831e93",
  network: "bitcoin-mainnet",
  entity_type: "block",
  source_id: "aws_public_blockchain_data",
  source_uri: "https://registry.opendata.aws/aws-public-blockchain/",
  source_record_id: "btc:blocks:0000000000000000000000000000000000000000000000000000000000000001",
  schema_version: "1.0.0",
  observed_at: "2026-12-05T11:55:00.000Z",
  received_at: "2026-12-05T11:56:00.000Z",
  block_number: "100",
  permission_record_id: permission.permission_id,
};

test("release preflight passes only when permission, provenance and quality all pass", () => {
  const result = assessChainRelease({
    sourceId: permission.source_id,
    observations: [observation],
    permission,
    operations,
    now,
  });
  assert.equal(result.eligible, true);
  assert.equal(result.reason, "PREFLIGHT_PASSED");
  assert.equal(result.permission.allowed, true);
  assert.equal(result.quality.valid, true);
});

test("missing permission keeps the entire batch withheld", () => {
  const result = assessChainRelease({
    sourceId: permission.source_id,
    observations: [observation],
    operations,
    now,
  });
  assert.equal(result.eligible, false);
  assert.ok(result.issues.includes("PERMISSION_RECORD_MISSING"));
});

test("one missing right atomically withholds the requested workflow", () => {
  const restricted = { ...permission, rights: { ...permission.rights, public_display: false } };
  const result = assessChainRelease({
    sourceId: permission.source_id,
    observations: [observation],
    permission: restricted,
    operations,
    now,
  });
  assert.equal(result.eligible, false);
  assert.ok(result.issues.includes("OPERATION_NOT_AUTHORISED"));
});

test("source mismatch in any observation withholds the batch", () => {
  const result = assessChainRelease({
    sourceId: permission.source_id,
    observations: [observation, { ...observation, source_id: "another_source" }],
    permission,
    operations,
    now,
  });
  assert.equal(result.eligible, false);
  assert.ok(result.provenance_issues.some((item) => item.reason === "SOURCE_ID_MISMATCH"));
});

test("permission record mismatch withholds the batch", () => {
  const result = assessChainRelease({
    sourceId: permission.source_id,
    observations: [{ ...observation, permission_record_id: null }],
    permission,
    operations,
    now,
  });
  assert.equal(result.eligible, false);
  assert.ok(result.provenance_issues.some((item) => item.reason === "PERMISSION_RECORD_ID_MISMATCH"));
});

test("stale observations withhold release even with complete rights", () => {
  const result = assessChainRelease({
    sourceId: permission.source_id,
    observations: [{ ...observation, observed_at: "2026-12-01T00:00:00.000Z" }],
    permission,
    operations,
    now,
  });
  assert.equal(result.eligible, false);
  assert.ok(result.issues.includes("STALE_OBSERVATIONS"));
});

test("empty batch is rejected", () => {
  const result = assessChainRelease({
    sourceId: permission.source_id,
    observations: [],
    permission,
    operations,
    now,
  });
  assert.equal(result.eligible, false);
  assert.equal(result.reason, "OBSERVATIONS_REQUIRED");
});
