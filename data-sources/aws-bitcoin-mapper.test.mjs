// Fixture-only tests: no S3 access, provider credentials, or production ingestion.
import test from "node:test";
import assert from "node:assert/strict";
import { mapAwsBitcoinRow } from "./aws-bitcoin-mapper.mjs";

const receivedAt = "2026-12-05T12:00:00.000Z";

test("maps a Bitcoin block with stable provenance and BIP122 chain identity", () => {
  const r = mapAwsBitcoinRow({ table: "blocks", receivedAt, row: {
    hash: "0000000000000000000000000000000000000000000000000000000000000001",
    number: 900000,
    timestamp: "2026-12-05T11:59:00Z",
    transaction_count: 2500
  }});
  assert.equal(r.valid, true);
  assert.equal(r.observation.entity_type, "block");
  assert.equal(r.observation.chain_id, "bip122:000000000019d6689c085ae165831e93");
  assert.equal(r.observation.block_number, "900000");
  assert.equal(r.observation.source_record_id, `btc:blocks:${"0".repeat(63)}1`);
});

test("maps transaction identity and input/output addresses without floating amounts", () => {
  const r = mapAwsBitcoinRow({ table: "transactions", receivedAt, row: {
    hash: "txid-1",
    block_hash: "block-1",
    block_number: 900000,
    block_timestamp: "2026-12-05T11:59:00Z",
    index: 7,
    inputs: [
      { address: "bc1qinput", value: 0.5 },
      { address: "bc1qinput", value: 0.1 }
    ],
    outputs: [{ address: "bc1qoutput", value: 0.59 }],
    fee: 0.01
  }});
  assert.equal(r.valid, true);
  assert.equal(r.observation.entity_type, "transaction");
  assert.equal(r.observation.transaction_hash, "txid-1");
  assert.equal(r.observation.transaction_index, 7);
  assert.deepEqual(r.observation.addresses, ["bc1qinput", "bc1qoutput"]);
  assert.equal(r.observation.amount_raw, null);
});

test("rejects unsupported tables, missing stable IDs and invalid timestamps", () => {
  assert.equal(mapAwsBitcoinRow({ table: "inputs", receivedAt, row: {} }).reason, "AWS_BITCOIN_TABLE_UNSUPPORTED");
  assert.equal(mapAwsBitcoinRow({ table: "blocks", receivedAt, row: { number: 1, timestamp: "2026-12-05T11:00:00Z" } }).reason, "STABLE_SOURCE_RECORD_ID_UNAVAILABLE");
  assert.equal(mapAwsBitcoinRow({ table: "blocks", receivedAt, row: { hash: "block", number: 1, timestamp: "bad" } }).reason, "SOURCE_TIMESTAMP_INVALID");
});

test("does not expose raw nested inputs/outputs or infer exact BTC amounts", () => {
  const r = mapAwsBitcoinRow({ table: "transactions", receivedAt, row: {
    hash: "txid-2",
    block_number: 1,
    block_timestamp: "2026-12-05T11:00:00Z",
    inputs: [{ address: "bc1q", value: 1.23456789, script_hex: "deadbeef" }],
    outputs: [{ address: "bc1qr", value: 1.2 }]
  }});
  assert.equal(r.valid, true);
  assert.equal(Object.hasOwn(r.observation, "inputs"), false);
  assert.equal(Object.hasOwn(r.observation, "outputs"), false);
  assert.equal(r.observation.amount_raw, null);
});
