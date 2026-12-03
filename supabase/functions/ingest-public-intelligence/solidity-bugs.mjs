const BUGS_URL = "https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs.json";
const BUGS_PAGE = "https://docs.soliditylang.org/en/develop/bugs.html";
const MAX_BUGS = 500;
const MAX_FIELD = 12_000;
const ALLOWED_SEVERITIES = new Set(["very low", "very low/low", "low", "low/medium", "medium", "medium/high", "high"]);

function boundedText(value, limit = MAX_FIELD) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function safeReferenceLink(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !["blog.soliditylang.org", "docs.soliditylang.org"].includes(url.hostname) ||
        url.username || url.password || url.port) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

export function parseSolidityKnownBugs(data, sourceUrl = BUGS_URL) {
  if (!Array.isArray(data) || data.length === 0) throw new Error("Solidity known-bugs response was not a non-empty array");
  if (data.length > MAX_BUGS) throw new Error("Solidity known-bugs response exceeded the 500-entry safety limit");
  let configuredUrl;
  try { configuredUrl = new URL(sourceUrl); } catch { throw new Error("Solidity known-bugs source URL is invalid"); }
  if (configuredUrl.protocol !== "https:" || configuredUrl.hostname !== "raw.githubusercontent.com" ||
      configuredUrl.pathname !== "/argotorg/solidity/develop/docs/bugs.json" ||
      configuredUrl.username || configuredUrl.password || configuredUrl.port || configuredUrl.search || configuredUrl.hash) {
    throw new Error("Solidity known-bugs source URL is not approved");
  }

  const seen = new Set();
  return data.flatMap((bug) => {
    if (!bug || typeof bug !== "object" || Array.isArray(bug)) return [];
    const uid = boundedText(bug.uid, 80);
    const name = boundedText(bug.name, 240);
    const summary = boundedText(bug.summary, 3000);
    const severity = boundedText(bug.severity, 40).toLowerCase();
    if (!/^SOL-\d{4}-\d+$/.test(uid) || !name || !summary || !ALLOWED_SEVERITIES.has(severity)) return [];
    const introduced = boundedText(bug.introduced, 80) || null;
    const fixed = boundedText(bug.fixed, 80) || null;
    const identity = [uid, name, introduced ?? "", fixed ?? ""].join(":");
    if (seen.has(identity)) return [];
    seen.add(identity);

    const conditions = {};
    if (bug.conditions && typeof bug.conditions === "object" && !Array.isArray(bug.conditions)) {
      for (const key of ["optimizer", "yulOptimizer", "ABIEncoderV2", "viaIR"]) {
        if (typeof bug.conditions[key] === "boolean") conditions[key] = bug.conditions[key];
      }
      if (typeof bug.conditions.evmVersion === "string") conditions.evmVersion = bug.conditions.evmVersion.slice(0, 100);
    }
    const link = safeReferenceLink(bug.link);
    return [{
      external_record_id: identity.slice(0, 500),
      source_url: link ?? BUGS_PAGE,
      raw_payload: bug,
      normalized_payload: {
        publisher: "Solidity compiler team",
        project: "Solidity",
        compiler: "solc",
        vulnerability_id: uid,
        bug_name: name,
        title: summary.slice(0, 500),
        summary,
        description: boundedText(bug.description),
        severity,
        introduced_version: introduced,
        fixed_version: fixed,
        published_at: boundedText(bug.publish, 100) || null,
        conditions,
        source_link: link,
        source_feed: configuredUrl.toString(),
        reference_page: BUGS_PAGE,
        evidence_note: "Official Solidity compiler known-bugs reference. This is a compiler-version vulnerability catalogue, not proof that a particular deployed contract is affected; compare verified compiler metadata and documented trigger conditions before assigning contract risk.",
      },
    }];
  });
}
