import test from "node:test";
import assert from "node:assert/strict";
import { runOfflineFixturePipeline } from "./offline-fixture-pipeline.mjs";

const receivedAt = "2026-12-05T12:00:00.000Z";
const btcBlock = {
  hash: "0000000000000000000000000000000000000000000000000000000000000001",
  number: 100,
  timestamp: "2026-12-05T11:59:00.000Z",
};
const ethBlock = {
  hash: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  number: 200,
  timestamp: "2026-12-05T11:58:00.000Z",
};

test("valid synthetic Bitcoin fixture is normalized without release", () => {
  const result = runOfflineFixturePipeline({
    sourceId: "aws_public_blockchain_data",
    chain: "bitcoin",
    table: "blocks",
    rows: [btcBlock],
    receivedAt,
    now: receivedAt,
  });
  assert.equal(result.valid, true);
  assert.equal(result.state, "validated_fixture_only");
  assert.equal(result.counts.mapped_rows, 1);
  assert.equal(result.rights_state, "withheld_pending_rights_review");
  assert.equal(result.publishable, false);
  assert.deepEqual(result.side_effects, {
    network_requests: 0,
    database_writes: 0,
    provider_activation: false,
  });
});

test("valid synthetic Ethereum fixture is normalized without release", () => {
  const result = runOfflineFixturePipeline({
    sourceId: "aws_public_blockchain_data",
    chain: "ethereum",
    table: "blocks",
    rows: [ethBlock],
    receivedAt,
    now: receivedAt,
  });
  assert.equal(result.valid, true);
  assert.equal(result.observations[0].chain_id, "eip155:1");
  assert.equal(result.publishable, false);
});

test("mixed valid and invalid rows are reported and withheld", () => {
  const result = runOfflineFixturePipeline({
    sourceId: "aws_public_blockchain_data",
    chain: "bitcoin",
    table: "blocks",
    rows: [btcBlock, { number: 101 }],
    receivedAt,
    now: receivedAt,
  });
  assert.equal(result.valid, false);
  assert.equal(result.counts.input_rows, 2);
  assert.equal(result.counts.mapped_rows, 1);
  assert.equal(result.counts.rejected_rows, 1);
  assert.equal(result.state, "review_required");
  assert.equal(result.publishable, false);
});

test("duplicate records fail batch quality", () => {
  const result = runOfflineFixturePipeline({
    sourceId: "aws_public_blockchain_data",
    chain: "bitcoin",
    table: "blocks",
    rows: [btcBlock, btcBlock],
    receivedAt,
    now: receivedAt,
  });
  assert.equal(result.valid, false);
  assert.ok(result.quality.issues.includes("DUPLICATE_SOURCE_RECORD_IDS"));
});

test("unknown source or chain fails closed", () => {
  const result = runOfflineFixturePipeline({
    sourceId: "unknown",
    chain: "bitcoin",
    table: "blocks",
    rows: [btcBlock],
    receivedAt,
    now: receivedAt,
  });
  assert.equal(result.valid, false);
  assert.equal(result.reason, "MAPPER_NOT_REGISTERED");
  assert.equal(result.publishable, false);
});

test("empty fixture and missing receive timestamp are rejected", () => {
  const empty = runOfflineFixturePipeline({
    sourceId: "aws_public_blockchain_data",
    chain: "bitcoin",
    table: "blocks",
    rows: [],
    receivedAt,
  });
  assert.equal(empty.reason, "NON_EMPTY_FIXTURE_ROWS_REQUIRED");
  const noTimestamp = runOfflineFixturePipeline({
    sourceId: "aws_public_blockchain_data",
    chain: "bitcoin",
    table: "blocks",
    rows: [btcBlock],
  });
  assert.equal(noTimestamp.reason, "RECEIVED_AT_REQUIRED");
});
