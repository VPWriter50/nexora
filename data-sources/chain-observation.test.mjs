import test from "node:test";
import assert from "node:assert/strict";
import { normalizeChainObservation, assessChainObservation } from "./chain-observation.mjs";

const base = {
  chain_id: "eip155:1",
  network: "ethereum-mainnet",
  entity_type: "token_transfer",
  source_id: "aws_public_blockchain_data",
  source_uri: "https://registry.opendata.aws/aws-public-blockchain/",
  source_record_id: "eth:2026-12-05:tx:abc:transfer:0",
  schema_version: "1.0.0",
  observed_at: "2026-12-05T10:00:00.000Z",
  received_at: "2026-12-05T10:05:00.000Z",
  block_number: "24000000",
  transaction_hash: "0xabc",
  addresses: ["0xA", "0xB", "0xA"],
  asset_id: "eip155:1/erc20:0xToken",
  amount_raw: "1000000000000000000",
  amount_decimals: 18,
};
const now = new Date("2026-12-05T10:10:00.000Z");

test("normalizes a chain observation and deduplicates addresses", () => {
  const result = normalizeChainObservation(base);
  assert.equal(result.valid, true);
  assert.equal(result.observation.block_number, "24000000");
  assert.equal(result.observation.amount_raw, "1000000000000000000");
  assert.deepEqual(result.observation.addresses, ["0xA", "0xB"]);
  assert.equal(Object.hasOwn(result.observation, "raw_payload"), false);
});

test("rejects missing provenance and insecure source URI", () => {
  assert.equal(normalizeChainObservation({ ...base, source_record_id: "" }).reason, "REQUIRED_FIELDS_MISSING");
  assert.equal(normalizeChainObservation({ ...base, source_uri: "http://example.com" }).reason, "SOURCE_URI_MUST_BE_HTTPS");
});

test("rejects malformed block numbers, amounts and entity types", () => {
  assert.equal(normalizeChainObservation({ ...base, block_number: "-1" }).reason, "BLOCK_NUMBER_INVALID");
  assert.equal(normalizeChainObservation({ ...base, amount_raw: 1.5 }).reason, "AMOUNT_RAW_MUST_BE_INTEGER_STRING");
  assert.equal(normalizeChainObservation({ ...base, entity_type: "wallet_balance" }).reason, "ENTITY_TYPE_UNSUPPORTED");
});

test("quality assessment passes a fresh, ordered observation", () => {
  const normalized = normalizeChainObservation(base).observation;
  assert.deepEqual(assessChainObservation(normalized, { now }), { valid: true, quality: "passed", issues: [] });
});

test("quality assessment flags stale, future and received-before-observed timestamps", () => {
  const stale = normalizeChainObservation({ ...base, observed_at: "2026-12-01T00:00:00Z", received_at: "2026-12-01T00:01:00Z" }).observation;
  assert.ok(assessChainObservation(stale, { now }).issues.includes("STALE_OBSERVATION"));
  const future = normalizeChainObservation({ ...base, observed_at: "2026-12-06T00:00:00Z", received_at: "2026-12-06T00:01:00Z" }).observation;
  assert.ok(assessChainObservation(future, { now }).issues.includes("OBSERVATION_FROM_FUTURE"));
  const reversed = normalizeChainObservation({ ...base, received_at: "2026-12-05T09:59:00Z" }).observation;
  assert.ok(assessChainObservation(reversed, { now }).issues.includes("RECEIVED_BEFORE_OBSERVED"));
});

test("does not infer data rights from a normalized observation", () => {
  const result = normalizeChainObservation(base);
  assert.equal(result.observation.permission_record_id, null);
});
