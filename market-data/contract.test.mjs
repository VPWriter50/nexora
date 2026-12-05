import test from "node:test";
import assert from "node:assert/strict";
import {
  validateMarketObservation,
  validatePermissionRecord,
  evaluateMarketDisplayGate,
  classifyFreshness,
} from "./contract.mjs";

const observation = {
  asset_id: "nexora:bitcoin",
  symbol: "BTC",
  name: "Bitcoin",
  source_id: "approved-source",
  source_label: "Approved Market Data Source",
  source_url: "https://provider.example/market-data",
  metric_key: "spot_price",
  metric_value: 42000,
  quote_currency: "USD",
  observed_at: "2026-12-05T12:00:00.000Z",
  received_at: "2026-12-05T12:00:02.000Z",
  freshness_state: "fresh",
  quality_state: "verified",
  methodology_version: "1.0.0",
  attribution_text: "Market data supplied by provider",
  attribution_url: "https://provider.example/terms",
  licence_record_id: "licence-2026-001",
};

const permission = {
  record_id: "licence-2026-001",
  provider_id: "approved-source",
  status: "approved",
  agreement_reference: "Signed data licence",
  agreement_url: "https://provider.example/agreement",
  reviewed_at: "2026-12-05T00:00:00.000Z",
  reviewed_by: "NEXORA rights reviewer",
  expires_at: "2027-12-05T00:00:00.000Z",
  scopes: ["public_display", "commercial_use", "redistribution"],
  allowed_metrics: ["spot_price"],
  territories: ["IN"],
  attribution_required: true,
  caching_allowed: false,
  historical_retention_days: 0,
  derived_analytics_allowed: false,
  ai_processing_allowed: false,
  redistribution_allowed: true,
  notes: "Test-only permission fixture; not a real provider approval."
};

test("accepts a structurally valid normalized observation", () => {
  assert.equal(validateMarketObservation(observation).valid, true);
});

test("rejects numeric strings and non-finite values", () => {
  assert.equal(validateMarketObservation({ ...observation, metric_value: "42000" }).code, "INVALID_METRIC");
  assert.equal(validateMarketObservation({ ...observation, metric_value: Infinity }).code, "INVALID_METRIC");
});

test("rejects future receipt ordering and non-HTTPS provenance", () => {
  assert.equal(validateMarketObservation({ ...observation, received_at: "2026-12-05T11:00:00.000Z" }).code, "TIMESTAMP_ORDER");
  assert.equal(validateMarketObservation({ ...observation, source_url: "http://provider.example" }).code, "INVALID_SOURCE_URL");
});

test("rejects raw payloads and credentials", () => {
  assert.equal(validateMarketObservation({ ...observation, raw_payload: { price: 1 } }).code, "FORBIDDEN_RAW_FIELD");
  assert.equal(validateMarketObservation({ ...observation, api_key: "secret" }).code, "FORBIDDEN_RAW_FIELD");
});

test("fails closed when permission is absent, expired or incomplete", () => {
  assert.equal(evaluateMarketDisplayGate(observation, null).allowed, false);
  assert.equal(evaluateMarketDisplayGate(observation, { ...permission, expires_at: "2026-12-05T00:00:00.000Z" }, new Date("2026-12-05T12:00:00.000Z")).reason, "PERMISSION_EXPIRED");
  assert.equal(evaluateMarketDisplayGate(observation, { ...permission, scopes: ["public_display"], redistribution_allowed: false }).reason, "REQUIRED_SCOPE_MISSING");
});

test("requires exact licence record and approved metric scope", () => {
  assert.equal(evaluateMarketDisplayGate(observation, { ...permission, record_id: "other" }).reason, "PERMISSION_NOT_VERIFIABLE");
  assert.equal(evaluateMarketDisplayGate(observation, { ...permission, allowed_metrics: ["ohlc"] }).reason, "METRIC_OUT_OF_SCOPE");
});

test("permits display only when structural and permission checks pass", () => {
  assert.deepEqual(
    evaluateMarketDisplayGate(observation, permission, new Date("2026-12-05T12:00:00.000Z")),
    { allowed: true, state: "fresh", reason: "PERMISSION_AND_OBSERVATION_VALID" },
  );
});

test("does not display unverified or withheld observations", () => {
  assert.equal(evaluateMarketDisplayGate({ ...observation, quality_state: "provisional" }, permission).reason, "OBSERVATION_NOT_DISPLAYABLE");
  assert.equal(evaluateMarketDisplayGate({ ...observation, freshness_state: "withheld" }, permission).reason, "OBSERVATION_NOT_DISPLAYABLE");
});

test("classifies freshness without relabelling stale observations as live", () => {
  const now = new Date("2026-12-05T12:10:00.000Z");
  assert.equal(classifyFreshness("2026-12-05T12:09:30.000Z", now), "fresh");
  assert.equal(classifyFreshness("2026-12-05T12:05:00.000Z", now), "delayed");
  assert.equal(classifyFreshness("2026-12-05T11:00:00.000Z", now), "stale");
  assert.equal(classifyFreshness("2026-12-05T12:11:00.000Z", now), "missing");
});

test("permission registry requires traceable agreement and explicit rights", () => {
  assert.equal(validatePermissionRecord(permission).valid, true);
  assert.equal(validatePermissionRecord({ ...permission, agreement_url: "http://provider.example" }).code, "PERMISSION_URL_INVALID");
  assert.equal(validatePermissionRecord({ ...permission, scopes: ["public_display", "commercial_use"], redistribution_allowed: false }).valid, true);
  assert.equal(validatePermissionRecord({ ...permission, caching_allowed: true }).code, "PERMISSION_SCOPE_CONFLICT");
  assert.equal(validatePermissionRecord({ ...permission, reviewed_by: "" }).code, "PERMISSION_FIELD_INVALID");
});
