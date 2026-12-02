const VERSION_INDEX_URL = "https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs_by_version.json";
const VERSION_REFERENCE = "https://docs.soliditylang.org/en/latest/bugs.html";
const MAX_VERSIONS = 250;
const MAX_BUGS_PER_VERSION = 250;
const VERSION_RE = /^\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?$/;
const BUG_NAME_RE = /^[A-Za-z][A-Za-z0-9_.-]{0,119}$/;

export function parseSolidityVersionBugIndex(data, sourceUrl = VERSION_INDEX_URL) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Solidity version-bug index was not an object");
  }
  if (Object.keys(data).length === 0) throw new Error("Solidity version-bug index was empty");
  if (Object.keys(data).length > MAX_VERSIONS) throw new Error("Solidity version-bug index exceeded the 250-version safety limit");

  let configuredUrl;
  try { configuredUrl = new URL(sourceUrl); } catch { throw new Error("Solidity version-bug source URL is invalid"); }
  if (configuredUrl.protocol !== "https:" || configuredUrl.hostname !== "raw.githubusercontent.com" ||
      configuredUrl.pathname !== "/argotorg/solidity/develop/docs/bugs_by_version.json" ||
      configuredUrl.username || configuredUrl.password || configuredUrl.port || configuredUrl.search || configuredUrl.hash) {
    throw new Error("Solidity version-bug source URL is not approved");
  }

  return Object.entries(data).flatMap(([version, entry]) => {
    if (!VERSION_RE.test(version) || !entry || typeof entry !== "object" || Array.isArray(entry) ||
        !Array.isArray(entry.bugs) || entry.bugs.length > MAX_BUGS_PER_VERSION) return [];
    const released = typeof entry.released === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(entry.released) ? entry.released : null;
    const bugs = [...new Set(entry.bugs.filter((name) => typeof name === "string" && BUG_NAME_RE.test(name)))].slice(0, MAX_BUGS_PER_VERSION);
    if (bugs.length === 0) return [];
    return [{
      external_record_id: `solc-version:${version}`,
      source_url: VERSION_REFERENCE,
      raw_payload: { version, released: entry.released ?? null, bugs },
      normalized_payload: {
        publisher: "Solidity compiler team",
        project: "Solidity",
        compiler: "solc",
        compiler_version: version,
        release_date: released,
        known_bug_names: bugs,
        known_bug_count: bugs.length,
        source_feed: configuredUrl.toString(),
        reference_page: VERSION_REFERENCE,
        evidence_note: "Official Solidity compiler version-to-known-bug index. A listed compiler version contains known compiler bug code, but this alone does not prove a particular contract is affected; match the specific bug's trigger conditions and verified compilation metadata.",
      },
    }];
  });
}
