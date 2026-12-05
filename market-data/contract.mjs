/**
 * NEXORA provider-neutral market-data contract.
 *
 * Pure validation and release-gate logic only. This module performs no network
 * requests, persistence, provider parsing, or user-interface rendering.
 */

export const MARKET_DATA_SCHEMA_VERSION = "1.0.0";

const ALLOWED_FRESHNESS = new Set(["fresh", "delayed", "stale", "missing", "withheld"]);
const ALLOWED_QUALITY = new Set(["verified", "provisional", "invalid"]);
const REQUIRED_PERMISSION_SCOPES = [
  "public_display",
  "commercial_use",
  "redistribution",
];

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const nonEmptyString = (value) =>
  typeof value === "string" && value.trim().length > 0;

const finiteNumber = (value) =>
  typeof value === "number" && Number.isFinite(value);

const isoDate = (value) => {
  if (!nonEmptyString(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
};

const fail = (code, message) => ({ valid: false, code, message });

/**
 * Validate the normalized, provider-agnostic observation envelope.
 * Values are never coerced: numeric strings, NaN and Infinity are rejected.
 */
export function validateMarketObservation(input) {
  if (!isRecord(input)) return fail("INVALID_ENVELOPE", "Observation must be an object.");

  const requiredStrings = [
    "asset_id",
    "symbol",
    "name",
    "source_id",
    "source_label",
    "metric_key",
    "quote_currency",
    "methodology_version",
  ];
  for (const key of requiredStrings) {
    if (!nonEmptyString(input[key])) {
      return fail("MISSING_FIELD", key + " must be a non-empty string.");
    }
  }

  if (!nonEmptyString(input.source_url) || !/^https:\/\//i.test(input.source_url)) {
    return fail("INVALID_SOURCE_URL", "source_url must be an HTTPS URL.");
  }
  if (!finiteNumber(input.metric_value)) {
    return fail("INVALID_METRIC", "metric_value must be a finite number.");
  }
  if (input.metric_value < 0) {
    return fail("NEGATIVE_METRIC", "Market metrics cannot be negative.");
  }
  if (!isoDate(input.observed_at) || !isoDate(input.received_at)) {
    return fail("INVALID_TIMESTAMP", "observed_at and received_at must be canonical ISO timestamps.");
  }
  if (Date.parse(input.received_at) < Date.parse(input.observed_at)) {
    return fail("TIMESTAMP_ORDER", "received_at cannot precede observed_at.");
  }
  if (!ALLOWED_FRESHNESS.has(input.freshness_state)) {
    return fail("INVALID_FRESHNESS", "freshness_state is not supported.");
  }
  if (!ALLOWED_QUALITY.has(input.quality_state)) {
    return fail("INVALID_QUALITY", "quality_state is not supported.");
  }
  if (!nonEmptyString(input.attribution_text) || !nonEmptyString(input.attribution_url)) {
    return fail("MISSING_ATTRIBUTION", "Attribution text and URL are required in the envelope.");
  }
  if (!/^https:\/\//i.test(input.attribution_url)) {
    return fail("INVALID_ATTRIBUTION_URL", "attribution_url must be HTTPS.");
  }
  if (!nonEmptyString(input.licence_record_id)) {
    return fail("MISSING_LICENCE_RECORD", "A traceable internal licence record is required.");
  }
  if (Object.hasOwn(input, "raw_payload") || Object.hasOwn(input, "api_key") ||
      Object.hasOwn(input, "secret") || Object.hasOwn(input, "authorization")) {
    return fail("FORBIDDEN_RAW_FIELD", "Raw provider payloads and credentials are not part of the client contract.");
  }

  return { valid: true, code: "VALID", message: "Observation envelope is structurally valid." };
}

/**
 * Fail-closed permission check. All requested scopes must be explicitly
 * approved in a current, traceable provider permission record.
 */
export function evaluateMarketDisplayGate(observation, permission, now = new Date()) {
  const structural = validateMarketObservation(observation);
  if (!structural.valid) {
    return { allowed: false, state: "withheld", reason: structural.code };
  }
  if (!isRecord(permission) || permission.status !== "approved" ||
      permission.record_id !== observation.licence_record_id ||
      !isoDate(permission.reviewed_at) || !isoDate(permission.expires_at)) {
    return { allowed: false, state: "withheld", reason: "PERMISSION_NOT_VERIFIABLE" };
  }
  const currentTime = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(currentTime) || Date.parse(permission.expires_at) <= currentTime) {
    return { allowed: false, state: "withheld", reason: "PERMISSION_EXPIRED" };
  }
  if (!Array.isArray(permission.scopes) ||
      REQUIRED_PERMISSION_SCOPES.some((scope) => !permission.scopes.includes(scope))) {
    return { allowed: false, state: "withheld", reason: "REQUIRED_SCOPE_MISSING" };
  }
  if (permission.allowed_metrics && !permission.allowed_metrics.includes(observation.metric_key)) {
    return { allowed: false, state: "withheld", reason: "METRIC_OUT_OF_SCOPE" };
  }
  if (observation.quality_state !== "verified" || observation.freshness_state === "invalid" ||
      observation.freshness_state === "missing" || observation.freshness_state === "withheld") {
    return { allowed: false, state: "withheld", reason: "OBSERVATION_NOT_DISPLAYABLE" };
  }
  return {
    allowed: true,
    state: observation.freshness_state,
    reason: "PERMISSION_AND_OBSERVATION_VALID",
  };
}

export function classifyFreshness(observedAt, now = new Date(), thresholds = {}) {
  if (!isoDate(observedAt)) return "missing";
  const currentTime = now instanceof Date ? now.getTime() : Date.parse(now);
  const observedTime = Date.parse(observedAt);
  if (!Number.isFinite(currentTime) || observedTime > currentTime) return "missing";
  const ageSeconds = Math.floor((currentTime - observedTime) / 1000);
  const freshSeconds = Number.isFinite(thresholds.freshSeconds) ? thresholds.freshSeconds : 60;
  const delayedSeconds = Number.isFinite(thresholds.delayedSeconds) ? thresholds.delayedSeconds : 300;
  if (ageSeconds <= freshSeconds) return "fresh";
  if (ageSeconds <= delayedSeconds) return "delayed";
  return "stale";
}
