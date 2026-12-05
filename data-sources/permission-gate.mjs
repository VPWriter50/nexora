/**
 * NEXORA source-rights gate.
 *
 * Access to a public endpoint or dataset is not a licence. This gate is
 * intentionally deny-by-default and evaluates each intended operation
 * against a source-specific, time-bounded permission record.
 */
export const REQUIRED_RIGHTS = Object.freeze([
  "query",
  "persist",
  "historical_storage",
  "public_display",
  "commercial_use",
  "redistribution",
  "derived_analytics",
  "ai_processing",
]);

const validDate = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value));

export function evaluateSourcePermission({
  sourceId,
  operation,
  permission,
  now = new Date(),
}) {
  if (typeof sourceId !== "string" || !sourceId.trim()) {
    return { allowed: false, reason: "SOURCE_ID_REQUIRED" };
  }
  if (!REQUIRED_RIGHTS.includes(operation)) {
    return { allowed: false, reason: "UNKNOWN_OPERATION" };
  }
  if (!permission || typeof permission !== "object") {
    return { allowed: false, reason: "PERMISSION_RECORD_MISSING" };
  }
  if (permission.source_id !== sourceId) {
    return { allowed: false, reason: "SOURCE_ID_MISMATCH" };
  }
  if (permission.status !== "approved") {
    return { allowed: false, reason: "PERMISSION_NOT_APPROVED" };
  }
  if (typeof permission.permission_id !== "string" || !permission.permission_id.trim()) {
    return { allowed: false, reason: "PERMISSION_ID_MISSING" };
  }
  if (typeof permission.evidence_url !== "string" || !/^https:\/\//i.test(permission.evidence_url)) {
    return { allowed: false, reason: "PERMISSION_EVIDENCE_MISSING" };
  }
  if (!validDate(permission.valid_from) || !validDate(permission.valid_until)) {
    return { allowed: false, reason: "PERMISSION_VALIDITY_INVALID" };
  }

  const timestamp = now instanceof Date ? now.getTime() : Date.parse(now);
  if (!Number.isFinite(timestamp)) {
    return { allowed: false, reason: "CURRENT_TIME_INVALID" };
  }
  if (timestamp < Date.parse(permission.valid_from)) {
    return { allowed: false, reason: "PERMISSION_NOT_YET_VALID" };
  }
  if (timestamp >= Date.parse(permission.valid_until)) {
    return { allowed: false, reason: "PERMISSION_EXPIRED" };
  }
  if (permission.rights?.[operation] !== true) {
    return { allowed: false, reason: "OPERATION_NOT_AUTHORISED" };
  }

  return {
    allowed: true,
    reason: "PERMISSION_CONFIRMED",
    permission_id: permission.permission_id,
    source_id: sourceId,
    operation,
    valid_until: permission.valid_until,
  };
}

/**
 * Evaluate a set of operations atomically. One missing right withholds the
 * entire requested workflow rather than partially publishing data.
 */
export function evaluateSourceWorkflow({ sourceId, operations, permission, now }) {
  if (!Array.isArray(operations) || operations.length === 0) {
    return { allowed: false, reason: "OPERATIONS_REQUIRED", checks: [] };
  }
  const checks = operations.map((operation) =>
    evaluateSourcePermission({ sourceId, operation, permission, now })
  );
  const denied = checks.find((check) => !check.allowed);
  return denied
    ? { allowed: false, reason: denied.reason, checks }
    : { allowed: true, reason: "ALL_OPERATIONS_AUTHORISED", checks };
}
