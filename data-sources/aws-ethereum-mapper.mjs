/**
 * AWS Public Blockchain Data — Ethereum row mapper.
 *
 * Offline mapping only. It performs no S3/network access and does not imply
 * permission to query, persist, publish, commercialise or redistribute data.
 *
 * Important: the published AWS Ethereum schema represents some token/ETH
 * values as floating-point "double". Those values are deliberately not mapped
 * to amount_raw because precision cannot be recovered after float conversion.
 */
import { normalizeChainObservation } from "./chain-observation.mjs";

const SOURCE_ID = "aws_public_blockchain_data";
const SOURCE_URI = "https://registry.opendata.aws/aws-public-blockchain/";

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

export function mapAwsEthereumRow({ table, row, receivedAt = new Date(), sourceUri = SOURCE_URI }) {
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    return { valid: false, reason: "ROW_REQUIRED", observation: null };
  }
  const received = iso(receivedAt);
  if (!received) return { valid: false, reason: "RECEIVED_AT_INVALID", observation: null };

  let entityType, recordId, observedAt, addresses = [], blockNumber, blockHash, txHash, txIndex, eventIndex, assetId;
  switch (table) {
    case "blocks":
      entityType = "block";
      blockHash = text(row.hash);
      blockNumber = integerString(row.number);
      observedAt = iso(row.timestamp);
      recordId = blockHash ? `eth:blocks:${blockHash}` : null;
      if (text(row.miner)) addresses = [text(row.miner)];
      break;
    case "transactions":
      entityType = "transaction";
      txHash = text(row.hash);
      blockHash = text(row.block_hash);
      blockNumber = integerString(row.block_number);
      observedAt = iso(row.block_timestamp);
      txIndex = Number.isSafeInteger(row.transaction_index) ? row.transaction_index : null;
      addresses = [text(row.from_address), text(row.to_address)].filter(Boolean);
      recordId = txHash ? `eth:transactions:${txHash}` : null;
      break;
    case "token_transfers":
      entityType = "token_transfer";
      txHash = text(row.transaction_hash);
      blockHash = text(row.block_hash);
      blockNumber = integerString(row.block_number);
      observedAt = iso(row.block_timestamp);
      eventIndex = Number.isSafeInteger(row.log_index) ? row.log_index : null;
      addresses = [text(row.from_address), text(row.to_address)].filter(Boolean);
      assetId = text(row.token_address) ? `eip155:1/erc20:${text(row.token_address)}` : null;
      recordId = txHash && eventIndex !== null ? `eth:token_transfers:${txHash}:${eventIndex}` : null;
      break;
    case "logs":
      entityType = "event_log";
      txHash = text(row.transaction_hash);
      blockHash = text(row.block_hash);
      blockNumber = integerString(row.block_number);
      observedAt = iso(row.block_timestamp);
      txIndex = Number.isSafeInteger(row.transaction_index) ? row.transaction_index : null;
      eventIndex = Number.isSafeInteger(row.log_index) ? row.log_index : null;
      if (text(row.address)) addresses = [text(row.address)];
      recordId = txHash && eventIndex !== null ? `eth:logs:${txHash}:${eventIndex}` : null;
      break;
    case "traces":
      entityType = "trace";
      txHash = text(row.transaction_hash);
      blockHash = text(row.block_hash);
      blockNumber = integerString(row.block_number);
      observedAt = iso(row.block_timestamp);
      txIndex = Number.isSafeInteger(row.transaction_index) ? row.transaction_index : null;
      addresses = [text(row.from_address), text(row.to_address)].filter(Boolean);
      recordId = text(row.trace_id) ? `eth:traces:${text(row.trace_id)}` : null;
      break;
    case "contracts":
      entityType = "contract";
      blockHash = text(row.block_hash);
      blockNumber = integerString(row.block_number);
      observedAt = iso(row.block_timestamp);
      if (text(row.address)) addresses = [text(row.address)];
      recordId = text(row.address) && blockNumber ? `eth:contracts:${text(row.address)}:${blockNumber}` : null;
      break;
    default:
      return { valid: false, reason: "AWS_ETHEREUM_TABLE_UNSUPPORTED", observation: null };
  }

  if (!recordId) return { valid: false, reason: "STABLE_SOURCE_RECORD_ID_UNAVAILABLE", observation: null };
  if (!observedAt) return { valid: false, reason: "SOURCE_TIMESTAMP_INVALID", observation: null };
  return normalizeChainObservation({
    chain_id: "eip155:1",
    network: "ethereum-mainnet",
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
    event_index: eventIndex,
    addresses,
    asset_id: assetId,
    // Intentionally omit AWS "double" value columns to avoid false precision.
    amount_raw: null,
    permission_record_id: null,
  });
}
