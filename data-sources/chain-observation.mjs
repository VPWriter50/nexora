/**
 * Canonical, provider-neutral on-chain observation envelope.
 * This is a normalized research record, not a universal raw-chain schema.
 * Chain-specific fields stay in provenance metadata, never copied wholesale.
 */
export const CHAIN_ENTITY_TYPES = Object.freeze([
  "block", "transaction", "event_log", "token_transfer", "trace", "contract"
]);

const isNonEmpty = (v) => typeof v === "string" && v.trim().length > 0;
const isIsoDate = (v) => typeof v === "string" && !Number.isNaN(Date.parse(v));

export function normalizeChainObservation(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, reason: "RECORD_REQUIRED", observation: null };
  }
  const required = ["chain_id", "network", "entity_type", "source_id", "source_uri", "source_record_id", "observed_at", "received_at", "schema_version"];
  const missing = required.filter((key) => !isNonEmpty(input[key]));
  if (missing.length) return { valid: false, reason: "REQUIRED_FIELDS_MISSING", missing, observation: null };
  if (!CHAIN_ENTITY_TYPES.includes(input.entity_type)) {
    return { valid: false, reason: "ENTITY_TYPE_UNSUPPORTED", observation: null };
  }
  if (!/^https:\/\//i.test(input.source_uri)) {
    return { valid: false, reason: "SOURCE_URI_MUST_BE_HTTPS", observation: null };
  }
  if (!isIsoDate(input.observed_at) || !isIsoDate(input.received_at)) {
    return { valid: false, reason: "TIMESTAMP_INVALID", observation: null };
  }
  if (input.block_number !== undefined && input.block_number !== null &&
      !(typeof input.block_number === "string" && /^\d+$/.test(input.block_number)) &&
      !(Number.isSafeInteger(input.block_number) && input.block_number >= 0)) {
    return { valid: false, reason: "BLOCK_NUMBER_INVALID", observation: null };
  }
  if (input.amount_raw !== undefined && input.amount_raw !== null &&
      (typeof input.amount_raw !== "string" || !/^\d+$/.test(input.amount_raw))) {
    return { valid: false, reason: "AMOUNT_RAW_MUST_BE_INTEGER_STRING", observation: null };
  }
  if (input.addresses !== undefined &&
      (!Array.isArray(input.addresses) || input.addresses.some((v) => !isNonEmpty(v)))) {
    return { valid: false, reason: "ADDRESSES_INVALID", observation: null };
  }

  const observation = {
    chain_id: input.chain_id.trim(),
    network: input.network.trim(),
    entity_type: input.entity_type,
    source_id: input.source_id.trim(),
    source_uri: input.source_uri,
    source_record_id: input.source_record_id.trim(),
    schema_version: input.schema_version.trim(),
    observed_at: new Date(input.observed_at).toISOString(),
    received_at: new Date(input.received_at).toISOString(),
    block_number: input.block_number == null ? null : String(input.block_number),
    block_hash: isNonEmpty(input.block_hash) ? input.block_hash : null,
    transaction_hash: isNonEmpty(input.transaction_hash) ? input.transaction_hash : null,
    transaction_index: Number.isSafeInteger(input.transaction_index) && input.transaction_index >= 0 ? input.transaction_index : null,
    event_index: Number.isSafeInteger(input.event_index) && input.event_index >= 0 ? input.event_index : null,
    addresses: Array.isArray(input.addresses) ? [...new Set(input.addresses)] : [],
    asset_id: isNonEmpty(input.asset_id) ? input.asset_id : null,
    amount_raw: input.amount_raw ?? null,
    amount_decimals: Number.isInteger(input.amount_decimals) && input.amount_decimals >= 0 && input.amount_decimals <= 255 ? input.amount_decimals : null,
    source_attribution: isNonEmpty(input.source_attribution) ? input.source_attribution : null,
    permission_record_id: isNonEmpty(input.permission_record_id) ? input.permission_record_id : null,
  };
  return { valid: true, reason: "NORMALIZED", observation };
}

/** Deterministic quality checks; warnings do not silently mutate source facts. */
export function assessChainObservation(observation, { now = new Date(), maxAgeMs = 36 * 60 * 60 * 1000 } = {}) {
  if (!observation || typeof observation !== "object") {
    return { valid: false, quality: "rejected", issues: ["OBSERVATION_REQUIRED"] };
  }
  const issues = [];
  const observed = Date.parse(observation.observed_at);
  const received = Date.parse(observation.received_at);
  const current = now instanceof Date ? now.getTime() : Date.parse(now);
  if (![observed, received, current].every(Number.isFinite)) issues.push("TIMESTAMP_INVALID");
  else {
    if (observed > current + 5 * 60 * 1000) issues.push("OBSERVATION_FROM_FUTURE");
    if (received < observed) issues.push("RECEIVED_BEFORE_OBSERVED");
    if (current - observed > maxAgeMs) issues.push("STALE_OBSERVATION");
  }
  if (!isNonEmpty(observation.source_record_id)) issues.push("SOURCE_RECORD_ID_MISSING");
  if (!isNonEmpty(observation.source_id)) issues.push("SOURCE_ID_MISSING");
  return {
    valid: issues.length === 0,
    quality: issues.length ? "review_required" : "passed",
    issues,
  };
}
