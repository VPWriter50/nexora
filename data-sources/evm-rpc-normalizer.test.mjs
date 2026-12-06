import test from "node:test";
import assert from "node:assert/strict";
import {
  evmHexQuantityToDecimal,
  normalizeEvmRpcBlock,
  normalizeEvmRpcReceiptLogs,
} from "./evm-rpc-normalizer.mjs";

const receivedAt = "2026-12-06T12:00:02.000Z";
const blockHash = "0x" + "a".repeat(64);
const txHash = "0x" + "b".repeat(64);
const topic = "0x" + "c".repeat(64);

test("converts EVM quantities exactly without floating point", () => {
  assert.equal(evmHexQuantityToDecimal("0x0"), "0");
  assert.equal(evmHexQuantityToDecimal("0x20000000000001"), "9007199254740993");
  assert.equal(evmHexQuantityToDecimal("0x01"), null);
  assert.equal(evmHexQuantityToDecimal("not-hex"), null);
});

test("normalizes a synthetic block with stable identity and provenance", () => {
  const result = normalizeEvmRpcBlock({
    hash: blockHash, number: "0x10", timestamp: "0x6752f1c0", transactions: [],
  }, { receivedAt });
  assert.equal(result.valid, true);
  assert.equal(result.observations.length, 1);
  assert.equal(result.observations[0].entity_type, "block");
  assert.equal(result.observations[0].block_number, "16");
  assert.equal(result.observations[0].source_id, "synthetic_evm_rpc_fixture");
  assert.match(result.observations[0].source_attribution, /not live provider data/);
});

test("normalizes receipt logs with stable transaction and log identity", () => {
  const result = normalizeEvmRpcReceiptLogs({
    transactionHash: txHash, blockHash, blockNumber: "0x10",
    transactionIndex: "0x2",
    logs: [{
      address: "0x" + "d".repeat(40), topics: [topic], logIndex: "0x3",
      transactionHash: txHash, blockHash, blockNumber: "0x10",
      transactionIndex: "0x2",
    }],
  }, { blockTimestamp: "2026-12-06T12:00:00.000Z", receivedAt });
  assert.equal(result.valid, true);
  assert.equal(result.observations.length, 1);
  assert.equal(result.observations[0].entity_type, "event_log");
  assert.equal(result.observations[0].source_record_id, "evm:log:" + txHash + ":3");
  assert.equal(result.observations[0].event_index, 3);
  assert.deepEqual(result.observations[0].addresses, ["0x" + "d".repeat(40)]);
});

test("fails closed on malformed block, receipt, logs, or timestamps", () => {
  assert.equal(normalizeEvmRpcBlock({}, { receivedAt }).reason, "BLOCK_HASH_INVALID");
  assert.equal(normalizeEvmRpcReceiptLogs(null, { receivedAt }).reason, "RECEIPT_REQUIRED");
  assert.equal(normalizeEvmRpcReceiptLogs({
    transactionHash: txHash, blockHash, blockNumber: "0x10", logs: [{ address: "0x123" }],
  }, { blockTimestamp: "2026-12-06T12:00:00Z", receivedAt }).reason, "LOG_ADDRESS_INVALID");
  assert.equal(normalizeEvmRpcBlock({
    hash: blockHash, number: "0x10", timestamp: "0xzz",
  }, { receivedAt }).reason, "BLOCK_TIMESTAMP_INVALID");
});

test("does not copy raw receipt payload, topics, or log data into normalized records", () => {
  const result = normalizeEvmRpcReceiptLogs({
    transactionHash: txHash, blockHash, blockNumber: "0x10", logs: [{
      address: "0x" + "d".repeat(40), topics: [topic], data: "0xdeadbeef",
      logIndex: "0x3",
    }],
  }, { blockTimestamp: "2026-12-06T12:00:00.000Z", receivedAt });
  assert.equal(result.valid, true);
  assert.equal(Object.hasOwn(result.observations[0], "topics"), false);
  assert.equal(Object.hasOwn(result.observations[0], "data"), false);
  assert.equal(Object.hasOwn(result.observations[0], "raw_payload"), false);
});
