/**
 * NEXORA chain release preflight.
 *
 * Pure, read-only composition of source-rights and batch-quality checks.
 * It does not fetch, persist, publish, or activate provider data.
 */
import { evaluateSourceWorkflow } from "./permission-gate.mjs";
import { assessChainBatch } from "./chain-batch-quality.mjs";

export function assessChainRelease({
  sourceId,
  observations,
  permission,
  operations,
  now = new Date(),
  maxAgeMs = 36 * 60 * 60 * 1000,
  expectContiguousBlocks = false,
}) {
  if (!Array.isArray(observations) || observations.length === 0) {
    return {
      eligible: false,
      reason: "OBSERVATIONS_REQUIRED",
      permission: null,
      quality: null,
      issues: ["OBSERVATIONS_REQUIRED"],
    };
  }
  if (typeof sourceId !== "string" || !sourceId.trim()) {
    return {
      eligible: false,
      reason: "SOURCE_ID_REQUIRED",
      permission: null,
      quality: null,
      issues: ["SOURCE_ID_REQUIRED"],
    };
  }

  const provenanceIssues = [];
  observations.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      provenanceIssues.push({ index, reason: "OBSERVATION_INVALID" });
      return;
    }
    if (item.source_id !== sourceId) {
      provenanceIssues.push({ index, reason: "SOURCE_ID_MISMATCH" });
    }
    if (!permission?.permission_id ||
        item.permission_record_id !== permission.permission_id) {
      provenanceIssues.push({ index, reason: "PERMISSION_RECORD_ID_MISMATCH" });
    }
  });

  const permissionResult = evaluateSourceWorkflow({
    sourceId,
    operations,
    permission,
    now,
  });
  const qualityResult = assessChainBatch(observations, {
    now,
    maxAgeMs,
    expectContiguousBlocks,
  });

  const issues = [
    ...provenanceIssues.map((item) => `${item.index}:${item.reason}`),
    ...(!permissionResult.allowed ? [permissionResult.reason] : []),
    ...(!qualityResult.valid ? qualityResult.issues : []),
  ];
  const eligible = issues.length === 0;

  return {
    eligible,
    reason: eligible ? "PREFLIGHT_PASSED" : "RELEASE_WITHHELD",
    permission: permissionResult,
    quality: qualityResult,
    provenance_issues: provenanceIssues,
    issues,
  };
}
