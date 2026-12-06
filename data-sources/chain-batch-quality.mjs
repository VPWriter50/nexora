/**
 * Deterministic batch-level checks for normalized chain observations.
 * This is a QA helper only: it never repairs, drops, or mutates source records.
 */
const nonEmpty = (v) => typeof v === "string" && v.trim().length > 0;
const integerHeight = (v) => typeof v === "string" && /^\d+$/.test(v);

export function assessChainBatch(observations, {
  now = new Date(),
  maxAgeMs = 36 * 60 * 60 * 1000,
  expectContiguousBlocks = false,
} = {}) {
  if (!Array.isArray(observations)) {
    return { valid: false, quality: "rejected", issues: ["OBSERVATION_ARRAY_REQUIRED"], summary: null };
  }
  const current = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(current) || !Number.isFinite(maxAgeMs) || maxAgeMs < 0) {
    return { valid: false, quality: "rejected", issues: ["QUALITY_OPTIONS_INVALID"], summary: null };
  }

  const seen = new Map();
  const duplicateRecordIds = [];
  const missingTimestamps = [];
  const staleIndexes = [];
  const futureIndexes = [];
  const nonMonotonicBlockIndexes = [];
  const blockGaps = [];
  const byChain = new Map();

  observations.forEach((item, index) => {
    if (!item || typeof item !== "object") {
      missingTimestamps.push(index);
      return;
    }
    const key = nonEmpty(item.source_id) && nonEmpty(item.source_record_id)
      ? `${item.source_id}|${item.source_record_id}` : null;
    if (key) {
      if (seen.has(key)) duplicateRecordIds.push({ key, first_index: seen.get(key), duplicate_index: index });
      else seen.set(key, index);
    }

    const observed = Date.parse(item.observed_at);
    if (!Number.isFinite(observed)) missingTimestamps.push(index);
    else {
      if (observed > current + 5 * 60 * 1000) futureIndexes.push(index);
      if (current - observed > maxAgeMs) staleIndexes.push(index);
    }

    if (item.entity_type === "block" && nonEmpty(item.chain_id) && integerHeight(item.block_number)) {
      if (!byChain.has(item.chain_id)) byChain.set(item.chain_id, []);
      byChain.get(item.chain_id).push({ height: BigInt(item.block_number), index });
    }
  });

  for (const [chainId, entries] of byChain) {
    for (let i = 1; i < entries.length; i++) {
      const previous = entries[i - 1], currentEntry = entries[i];
      if (currentEntry.height <= previous.height) {
        nonMonotonicBlockIndexes.push({ chain_id: chainId, previous_index: previous.index, index: currentEntry.index });
      } else if (expectContiguousBlocks && currentEntry.height > previous.height + 1n) {
        blockGaps.push({
          chain_id: chainId,
          after_height: previous.height.toString(),
          before_height: currentEntry.height.toString(),
          missing_blocks: (currentEntry.height - previous.height - 1n).toString(),
        });
      }
    }
  }

  const issues = [];
  if (duplicateRecordIds.length) issues.push("DUPLICATE_SOURCE_RECORD_IDS");
  if (missingTimestamps.length) issues.push("MISSING_OR_INVALID_OBSERVATION_TIMESTAMPS");
  if (staleIndexes.length) issues.push("STALE_OBSERVATIONS");
  if (futureIndexes.length) issues.push("FUTURE_OBSERVATIONS");
  if (nonMonotonicBlockIndexes.length) issues.push("NON_MONOTONIC_BLOCK_HEIGHTS");
  if (blockGaps.length) issues.push("BLOCK_HEIGHT_GAPS");

  return {
    valid: issues.length === 0,
    quality: issues.length ? "review_required" : "passed",
    issues,
    summary: {
      total: observations.length,
      chains: byChain.size,
      duplicate_record_ids: duplicateRecordIds,
      missing_timestamps: missingTimestamps,
      stale_indexes: staleIndexes,
      future_indexes: futureIndexes,
      non_monotonic_block_indexes: nonMonotonicBlockIndexes,
      block_gaps: blockGaps,
    },
  };
}
