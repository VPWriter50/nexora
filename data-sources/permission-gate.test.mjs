import test from "node:test";
import assert from "node:assert/strict";
import {
  REQUIRED_RIGHTS,
  evaluateSourcePermission,
  evaluateSourceWorkflow,
} from "./permission-gate.mjs";

const now = new Date("2026-12-05T12:00:00.000Z");
const approved = {
  permission_id: "perm-test-001",
  source_id: "example_provider",
  status: "approved",
  evidence_url: "https://provider.example/terms",
  valid_from: "2026-12-01T00:00:00.000Z",
  valid_until: "2027-01-01T00:00:00.000Z",
  rights: Object.fromEntries(REQUIRED_RIGHTS.map((right) => [right, true])),
};

test("missing permission record is denied", () => {
  assert.deepEqual(
    evaluateSourcePermission({ sourceId: "example_provider", operation: "query", permission: null, now }),
    { allowed: false, reason: "PERMISSION_RECORD_MISSING" },
  );
});

test("catalogue status or endpoint availability cannot substitute for approval", () => {
  const pending = { ...approved, status: "pending" };
  assert.equal(evaluateSourcePermission({ sourceId: approved.source_id, operation: "query", permission: pending, now }).allowed, false);
});

test("permission is source-specific", () => {
  assert.equal(evaluateSourcePermission({ sourceId: "other_provider", operation: "query", permission: approved, now }).reason, "SOURCE_ID_MISMATCH");
});

test("each operation requires its own explicit true right", () => {
  const restricted = { ...approved, rights: { ...approved.rights, redistribution: false } };
  assert.equal(evaluateSourcePermission({ sourceId: approved.source_id, operation: "redistribution", permission: restricted, now }).reason, "OPERATION_NOT_AUTHORISED");
  assert.equal(evaluateSourcePermission({ sourceId: approved.source_id, operation: "public_display", permission: restricted, now }).allowed, true);
});

test("expired and not-yet-valid permissions are denied", () => {
  assert.equal(evaluateSourcePermission({ sourceId: approved.source_id, operation: "query", permission: { ...approved, valid_until: "2026-12-05T12:00:00.000Z" }, now }).reason, "PERMISSION_EXPIRED");
  assert.equal(evaluateSourcePermission({ sourceId: approved.source_id, operation: "query", permission: { ...approved, valid_from: "2026-12-06T00:00:00.000Z" }, now }).reason, "PERMISSION_NOT_YET_VALID");
});

test("missing evidence and malformed operation fail closed", () => {
  assert.equal(evaluateSourcePermission({ sourceId: approved.source_id, operation: "query", permission: { ...approved, evidence_url: "" }, now }).reason, "PERMISSION_EVIDENCE_MISSING");
  assert.equal(evaluateSourcePermission({ sourceId: approved.source_id, operation: "export_raw", permission: approved, now }).reason, "UNKNOWN_OPERATION");
});

test("multi-operation workflow is atomic and reports every check", () => {
  const restricted = { ...approved, rights: { ...approved.rights, ai_processing: false } };
  const result = evaluateSourceWorkflow({ sourceId: approved.source_id, operations: ["query", "persist", "ai_processing"], permission: restricted, now });
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "OPERATION_NOT_AUTHORISED");
  assert.equal(result.checks.length, 3);
});

test("all rights are individually represented", () => {
  assert.deepEqual(REQUIRED_RIGHTS, ["query", "persist", "historical_storage", "public_display", "commercial_use", "redistribution", "derived_analytics", "ai_processing"]);
});
