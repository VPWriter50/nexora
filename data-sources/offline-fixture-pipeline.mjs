/**
 * NEXORA offline fixture pipeline.
 *
 * Deterministic, local-only transformation of synthetic or user-supplied
 * fixture rows. No network access, provider queries, database writes, or
 * publishing. Passing this pipeline is not source permission.
 */
import { mapAwsBitcoinRow } from "./aws-bitcoin-mapper.mjs";
import { mapAwsEthereumRow } from "./aws-ethereum-mapper.mjs";
import { assessChainBatch } from "./chain-batch-quality.mjs";

const MAPPERS = Object.freeze({
  aws_public_blockchain_data: Object.freeze({
    bitcoin: mapAwsBitcoinRow,
    ethereum: mapAwsEthereumRow,
  }),
});

export function runOfflineFixturePipeline({
  sourceId,
  chain,
  table,
  rows,
  receivedAt,
  now = receivedAt,
  maxAgeMs = 36 * 60 * 60 * 1000,
  expectContiguousBlocks = false,
}) {
  if (typeof sourceId !== "string" || !sourceId.trim()) {
    return { valid: false, state: "rejected", reason: "SOURCE_ID_REQUIRED", publishable: false };
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return { valid: false, state: "rejected", reason: "NON_EMPTY_FIXTURE_ROWS_REQUIRED", publishable: false };
  }
  const mapper = MAPPERS[sourceId]?.[chain];
  if (!mapper) {
    return { valid: false, state: "rejected", reason: "MAPPER_NOT_REGISTERED", publishable: false };
  }
  if (typeof table !== "string" || !table.trim()) {
    return { valid: false, state: "rejected", reason: "TABLE_REQUIRED", publishable: false };
  }
  if (!receivedAt || Number.isNaN(Date.parse(receivedAt))) {
    return { valid: false, state: "rejected", reason: "RECEIVED_AT_REQUIRED", publishable: false };
  }

  const mapped = rows.map((row, index) => {
    const result = mapper({ table, row, receivedAt });
    return result.valid
      ? { index, valid: true, observation: result.observation }
      : { index, valid: false, reason: result.reason };
  });
  const observations = mapped.filter((item) => item.valid).map((item) => item.observation);
  const quality = observations.length
    ? assessChainBatch(observations, { now, maxAgeMs, expectContiguousBlocks })
    : { valid: false, quality: "rejected", issues: ["NO_VALID_OBSERVATIONS"], summary: null };
  const invalidRows = mapped.filter((item) => !item.valid);
  const valid = invalidRows.length === 0 && quality.valid;

  return {
    valid,
    state: valid ? "validated_fixture_only" : "review_required",
    reason: valid ? "FIXTURE_VALIDATED_NOT_RELEASED" : "FIXTURE_VALIDATION_FAILED",
    source_id: sourceId,
    chain,
    table,
    counts: {
      input_rows: rows.length,
      mapped_rows: observations.length,
      rejected_rows: invalidRows.length,
    },
    rejected_rows: invalidRows,
    quality,
    observations,
    rights_state: "withheld_pending_rights_review",
    publishable: false,
    side_effects: {
      network_requests: 0,
      database_writes: 0,
      provider_activation: false,
    },
  };
}
