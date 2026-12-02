const VERSION_RE = /^([0-9]+)\\.([0-9]+)\\.([0-9]+)$/;
const CONDITION_KEYS = ["optimizer", "yulOptimizer", "ABIEncoderV2", "viaIR", "evmVersion"];

function parseVersion(value) {
  if (typeof value !== "string") return null;
  const match = VERSION_RE.exec(value.trim());
  return match ? match.slice(1).map(Number) : null;
}

function compareVersions(left, right) {
  for (let i = 0; i < 3; i++) {
    if (left[i] !== right[i]) return left[i] < right[i] ? -1 : 1;
  }
  return 0;
}

function validEvidenceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

function conditionAssessment(conditions, metadata) {
  const unknown = [];
  for (const key of CONDITION_KEYS) {
    if (!Object.hasOwn(conditions ?? {}, key)) continue;
    const expected = conditions[key];
    const actual = metadata[key];
    if (actual === undefined || actual === null) {
      unknown.push(key);
      continue;
    }
    if (actual !== expected) return { matches: false, unknown: [] };
  }
  return { matches: true, unknown };
}

/**
 * Compare source-verified Solidity compilation metadata against the official
 * compiler bug catalogue. A match is only a review lead: it does not prove
 * that the affected code pattern is present or reachable in deployed bytecode.
 */
export function assessSolidityCompilerExposure({ metadata, bugs, versionIndex = null } = {}) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error("Verified compiler metadata is required");
  }
  if (metadata.verified !== true || !validEvidenceUrl(metadata.evidence_url)) {
    throw new Error("Compiler metadata must be marked verified and include an HTTPS evidence URL");
  }
  if (metadata.compiler !== "solc") throw new Error("Only Solidity compiler metadata is supported");
  const version = parseVersion(metadata.version);
  if (!version) throw new Error("A stable numeric Solidity compiler version is required");
  if (!Array.isArray(bugs)) throw new Error("Compiler bug catalogue must be an array");

  const indexedNames = versionIndex && versionIndex[metadata.version] && Array.isArray(versionIndex[metadata.version].bugs)
    ? new Set(versionIndex[metadata.version].bugs)
    : null;
  const assessments = [];

  for (const bug of bugs) {
    if (!bug || typeof bug !== "object" || typeof bug.name !== "string") continue;
    const introduced = parseVersion(bug.introduced);
    const fixed = parseVersion(bug.fixed);
    if (!introduced || !fixed) continue;
    if (compareVersions(version, introduced) < 0 || compareVersions(version, fixed) >= 0) continue;
    if (indexedNames && !indexedNames.has(bug.name)) continue;

    const conditions = conditionAssessment(bug.conditions, metadata);
    if (!conditions.matches) continue;
    assessments.push({
      vulnerability_id: bug.uid ?? null,
      bug_name: bug.name,
      severity: bug.severity ?? "unrated",
      introduced_version: bug.introduced,
      fixed_version: bug.fixed,
      status: conditions.unknown.length ? "metadata_incomplete" : "potential_compiler_bug_review",
      unknown_conditions: conditions.unknown,
      source_link: validEvidenceUrl(bug.link) ? bug.link : null,
      evidence_url: metadata.evidence_url,
      assessment_note: "Compiler version and supplied settings overlap this known-bug entry. This is not proof the affected code pattern exists, is reachable, or affects deployed behavior. Review source/bytecode, bug-specific trigger conditions and exploitability.",
    });
  }

  return {
    compiler: "solc",
    compiler_version: metadata.version,
    evidence_url: metadata.evidence_url,
    status: assessments.length === 0 ? "no_known_version_match" : assessments.some(x => x.status === "metadata_incomplete") ? "review_metadata_incomplete" : "potential_compiler_bug_review",
    candidate_count: assessments.length,
    candidates: assessments,
    disclaimer: "A compiler-version match is a screening lead only. It is not a vulnerability finding, exploit confirmation, or security audit.",
  };
}
