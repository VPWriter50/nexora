/**
 * AWS Public Blockchain Data — Bitcoin row mapper.
 *
 * Offline fixture transformation only. No S3/network access, credentials,
 * database writes, or data-rights inference.
 *
 * The published BTC transactions schema stores input/output values as
 * floating-point doubles. Addresses and stable identifiers are mapped;
 * amounts, fees and balances are deliberately excluded.
 */
import { normalizeChainObservation } from "./chain-observation.mjs";

const SOURCE_ID = "aws_public_blockchain_data";
const SOURCE_URI = "https://registry.opendata.aws/aws-public-blockchain/";
const BITCOIN_MAINNET_CHAIN_ID = "bip122:000000000019d6689c085ae165831e93";

const text = (value) => typeof value === "string" && value.trim() ? value.trim() : null;
const iso = (value) => {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString();
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) return new Date(value).toISOString();
  return null;
};
const integerString = (value) => {
  if (typeof value === "string" && /^\d+$/.test(value)) return value;
  if (Number.isSafeInteger(value) && value >= 0) return String(value);
  return null;
};
const safeIndex = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
const collectAddresses = (row) => {
  const values = [];
  for (const group of [row.inputs, row.outputs]) {
    if (!Array.isArray(group)) continue;
    for (const item of group) {
      const address = text(item?.address);
      if (address) values.push(address);
    }
  }
  return [...new Set(values)];
};

export function mapAwsBitcoinRow({ table, row, receivedAt = new Date(), sourceUri = SOURCE_URI }) {
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    return { valid: false, reason: "ROW_REQUIRED", observation: null };
  }
  const received = iso(receivedAt);
  if (!received) return { valid: false, reason: "RECEIVED_AT_INVALID", observation: null };

  let entityType, recordId, observedAt, blockNumber, blockHash, txHash, txIndex, addresses = [];
  switch (table) {
    case "blocks":
      entityType = "block";
      blockHash = text(row.hash);
      blockNumber = integerString(row.number);
      observedAt = iso(row.timestamp);
      recordId = blockHash ? `btc:blocks:${blockHash}` : null;
      break;
    case "transactions":
      entityType = "transaction";
      txHash = text(row.hash);
      blockHash = text(row.block_hash);
      blockNumber = integerString(row.block_number);
      observedAt = iso(row.block_timestamp);
      txIndex = safeIndex(row.index);
      addresses = collectAddresses(row);
      recordId = txHash ? `btc:transactions:${txHash}` : null;
      break;
    default:
      return { valid: false, reason: "AWS_BITCOIN_TABLE_UNSUPPORTED", observation: null };
  }

  if (!recordId) return { valid: false, reason: "STABLE_SOURCE_RECORD_ID_UNAVAILABLE", observation: null };
  if (!observedAt) return { valid: false, reason: "SOURCE_TIMESTAMP_INVALID", observation: null };
  return normalizeChainObservation({
    chain_id: BITCOIN_MAINNET_CHAIN_ID,
    network: "bitcoin-mainnet",
    entity_type: entityType,
    source_id: SOURCE_ID,
    source_uri: sourceUri,
    source_record_id: recordId,
    schema_version: "1.0.0",
    observed_at: observedAt,
    received_at: received,
    block_number: blockNumber,
    block_hash: blockHash,
    transaction_hash: txHash,
    transaction_index: txIndex,
    addresses,
    // AWS BTC transaction inputs/outputs, fee and value columns are doubles.
    // Never treat those values as exact satoshis.
    amount_raw: null,
    permission_record_id: null,
  });
}
