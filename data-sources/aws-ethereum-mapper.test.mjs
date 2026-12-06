// Fixture-only tests: no S3 access, provider credentials, or production ingestion.
import test from "node:test";
import assert from "node:assert/strict";
import { mapAwsEthereumRow } from "./aws-ethereum-mapper.mjs";

const receivedAt = "2026-12-05T12:00:00.000Z";

test("maps an AWS Ethereum block row with provenance", () => {
  const r = mapAwsEthereumRow({ table: "blocks", receivedAt, row: {
    number: 24000000, hash: "0xblock", timestamp: "2026-12-05T11:59:00Z", miner: "0xminer"
  }});
  assert.equal(r.valid, true);
  assert.equal(r.observation.entity_type, "block");
  assert.equal(r.observation.block_number, "24000000");
  assert.equal(r.observation.source_id, "aws_public_blockchain_data");
});

test("maps a token transfer without treating floating-point value as exact", () => {
  const r = mapAwsEthereumRow({ table: "token_transfers", receivedAt, row: {
    transaction_hash: "0xtx", block_hash: "0xblock", block_number: 24000000,
    block_timestamp: "2026-12-05T11:59:00Z", log_index: 4,
    token_address: "0xtoken", from_address: "0xfrom", to_address: "0xto",
    value: 123456789.12345678
  }});
  assert.equal(r.valid, true);
  assert.equal(r.observation.entity_type, "token_transfer");
  assert.equal(r.observation.amount_raw, null);
  assert.equal(r.observation.asset_id, "eip155:1/erc20:0xtoken");
  assert.deepEqual(r.observation.addresses, ["0xfrom", "0xto"]);
});

test("maps logs and traces with stable record keys", () => {
  const log = mapAwsEthereumRow({ table: "logs", receivedAt, row: {
    transaction_hash: "0xtx", log_index: 2, block_number: 10,
    block_timestamp: "2026-12-05T11:00:00Z", address: "0xcontract"
  }});
  const trace = mapAwsEthereumRow({ table: "traces", receivedAt, row: {
    transaction_hash: "0xtx", trace_id: "trace-1", block_number: 10,
    block_timestamp: "2026-12-05T11:00:00Z", from_address: "0xa", to_address: "0xb"
  }});
  assert.equal(log.valid, true);
  assert.equal(log.observation.source_record_id, "eth:logs:0xtx:2");
  assert.equal(trace.valid, true);
  assert.equal(trace.observation.source_record_id, "eth:traces:trace-1");
});

test("rejects unsupported table, missing stable key and invalid timestamp", () => {
  assert.equal(mapAwsEthereumRow({ table: "receipts", receivedAt, row: {} }).reason, "AWS_ETHEREUM_TABLE_UNSUPPORTED");
  assert.equal(mapAwsEthereumRow({ table: "token_transfers", receivedAt, row: { transaction_hash: "0xtx", block_timestamp: "2026-12-05T11:00:00Z" } }).reason, "STABLE_SOURCE_RECORD_ID_UNAVAILABLE");
  assert.equal(mapAwsEthereumRow({ table: "blocks", receivedAt, row: { hash: "0xblock", number: 1, timestamp: "bad" } }).reason, "SOURCE_TIMESTAMP_INVALID");
});

test("never maps raw AWS row fields or binary floating-point amounts", () => {
  const r = mapAwsEthereumRow({ table: "transactions", receivedAt, row: {
    hash: "0xtx", block_number: 1, block_timestamp: "2026-12-05T11:00:00Z",
    from_address: "0xa", to_address: "0xb", value: 0.123456789123456789,
    input: "0xsecretpayload"
  }});
  assert.equal(r.valid, true);
  assert.equal(Object.hasOwn(r.observation, "input"), false);
  assert.equal(r.observation.amount_raw, null);
});
