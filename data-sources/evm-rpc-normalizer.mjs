/**
 * Provider-neutral EVM JSON-RPC normalizers.
 *
 * Fixture-only transformation layer. This module performs no network calls,
 * reads no credentials, writes no database rows, and does not grant permission
 * to use any particular RPC provider. Use synthetic fixtures in tests.
 */
import { normalizeChainObservation } from "./chain-observation.mjs";

const SOURCE_ID = "synthetic_evm_rpc_fixture";
const SOURCE_URI = "https://ethereum.org/developers/docs/apis/json-rpc/";
const HEX_QUANTITY = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const HASH32 = /^0x[0-9a-f]{64}$/i;
const ADDRESS20 = /^0x[0-9a-f]{40}$/i;

function hexToDecimal(value) {
  if (typeof value !== "string" || !HEX_QUANTITY.test(value)) return null;
  try { return BigInt(value).toString(10); } catch { return null; }
}

function hexToSafeInteger(value) {
  const decimal = hexToDecimal(value);
  if (decimal === null) return null;
  const number = Number(decimal);
  return Number.isSafeInteger(number) ? number : null;
}

function isoFromUnixHex(value) {
  const seconds = hexToSafeInteger(value);
  if (seconds === null) return null;
  const date = new Date(seconds * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function receivedIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function fail(reason) {
  return { valid: false, reason, observations: [] };
}

export function normalizeEvmRpcBlock(block, {
  chainId = "1",
  network = "Ethereum",
  receivedAt = new Date(),
} = {}) {
  if (!block || typeof block !== "object" || Array.isArray(block)) return fail("BLOCK_REQUIRED");
  if (!HASH32.test(block.hash ?? "")) return fail("BLOCK_HASH_INVALID");
  const blockNumber = hexToDecimal(block.number);
  if (blockNumber === null) return fail("BLOCK_NUMBER_INVALID");
  const observedAt = isoFromUnixHex(block.timestamp);
  if (!observedAt) return fail("BLOCK_TIMESTAMP_INVALID");
  const received = receivedIso(receivedAt);
  if (!received) return fail("RECEIVED_AT_INVALID");

  const result = normalizeChainObservation({
    chain_id: String(chainId),
    network,
    entity_type: "block",
    source_id: SOURCE_ID,
    source_uri: SOURCE_URI,
    source_record_id: "evm:block:" + block.hash.toLowerCase(),
    schema_version: "evm-rpc-fixture/1.0.0",
    observed_at: observedAt,
    received_at: received,
    block_number: blockNumber,
    block_hash: block.hash.toLowerCase(),
    source_attribution: "Synthetic EVM JSON-RPC fixture; not live provider data",
  });
  if (!result.valid) return fail(result.reason);
  return { valid: true, reason: "NORMALIZED", observations: [result.observation] };
}

export function normalizeEvmRpcReceiptLogs(receipt, {
  chainId = "1",
  network = "Ethereum",
  blockTimestamp,
  receivedAt = new Date(),
} = {}) {
  if (!receipt || typeof receipt !== "object" || Array.isArray(receipt)) return fail("RECEIPT_REQUIRED");
  if (!HASH32.test(receipt.transactionHash ?? "")) return fail("TRANSACTION_HASH_INVALID");
  if (!HASH32.test(receipt.blockHash ?? "")) return fail("BLOCK_HASH_INVALID");
  const blockNumber = hexToDecimal(receipt.blockNumber);
  if (blockNumber === null) return fail("BLOCK_NUMBER_INVALID");
  const observedAt = typeof blockTimestamp === "string" && !Number.isNaN(Date.parse(blockTimestamp))
    ? new Date(blockTimestamp).toISOString() : isoFromUnixHex(blockTimestamp);
  if (!observedAt) return fail("BLOCK_TIMESTAMP_INVALID");
  const received = receivedIso(receivedAt);
  if (!received) return fail("RECEIVED_AT_INVALID");
  if (!Array.isArray(receipt.logs)) return fail("RECEIPT_LOGS_INVALID");

  const observations = [];
  for (const log of receipt.logs) {
    if (!log || typeof log !== "object" || !ADDRESS20.test(log.address ?? "")) return fail("LOG_ADDRESS_INVALID");
    if (!HASH32.test(log.transactionHash ?? receipt.transactionHash)) return fail("LOG_TRANSACTION_HASH_INVALID");
    if (!HASH32.test(log.blockHash ?? receipt.blockHash)) return fail("LOG_BLOCK_HASH_INVALID");
    const logIndex = hexToSafeInteger(log.logIndex);
    const logBlock = hexToDecimal(log.blockNumber ?? receipt.blockNumber);
    if (logIndex === null || logBlock === null) return fail("LOG_POSITION_INVALID");
    const topics = Array.isArray(log.topics) ? log.topics : [];
    if (topics.some(topic => typeof topic !== "string" || !HASH32.test(topic))) return fail("LOG_TOPICS_INVALID");

    const result = normalizeChainObservation({
      chain_id: String(chainId),
      network,
      entity_type: "event_log",
      source_id: SOURCE_ID,
      source_uri: SOURCE_URI,
      source_record_id: "evm:log:" + receipt.transactionHash.toLowerCase() + ":" + logIndex,
      schema_version: "evm-rpc-fixture/1.0.0",
      observed_at: observedAt,
      received_at: received,
      block_number: logBlock,
      block_hash: (log.blockHash ?? receipt.blockHash).toLowerCase(),
      transaction_hash: (log.transactionHash ?? receipt.transactionHash).toLowerCase(),
      transaction_index: hexToSafeInteger(log.transactionIndex ?? receipt.transactionIndex),
      event_index: logIndex,
      addresses: [log.address.toLowerCase()],
      source_attribution: "Synthetic EVM JSON-RPC fixture; not live provider data",
    });
    if (!result.valid) return fail(result.reason);
    observations.push(result.observation);
  }
  return { valid: true, reason: "NORMALIZED", observations };
}

/** Exact integer conversion helper for tests and future provider adapters. */
export function evmHexQuantityToDecimal(value) {
  return hexToDecimal(value);
}
