const MAX_RESULTS = 30;

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function safeGitHubRepositoryUrl(value, fullName) {
  try {
    const url = new URL(value);
    const parts = fullName.split("/");
    return url.protocol === "https:" &&
      url.hostname === "github.com" &&
      !url.username && !url.password &&
      url.pathname.replace(/\\/$/, "").toLowerCase() === `/${parts[0]}/${parts[1]}`.toLowerCase() &&
      !url.search && !url.hash;
  } catch {
    return false;
  }
}

/**
 * Normalize GitHub repository search results as discovery leads.
 * This intentionally excludes forks, archived repositories, malformed identities,
 * and non-canonical URLs. It never asserts that a campaign, grant or token is real.
 */
export function parseGitHubRepositorySearch(data, query, recordType) {
  if (!Array.isArray(data?.items)) throw new Error("GitHub repository search response was not recognised");
  if (typeof query !== "string" || !query.trim()) throw new Error("GitHub discovery query is required");
  if (typeof recordType !== "string" || !/^[a-z][a-z0-9_]{2,80}$/.test(recordType)) throw new Error("Invalid GitHub discovery record type");

  return data.items.slice(0, MAX_RESULTS).flatMap((item) => {
    const fullName = clean(item?.full_name);
    if (!/^[A-Za-z0-9_.-]{1,100}\\/[A-Za-z0-9_.-]{1,100}$/.test(fullName)) return [];
    if (!safeGitHubRepositoryUrl(clean(item?.html_url), fullName)) return [];
    if (item.archived === true || item.fork === true || item.disabled === true) return [];
    const pushedAt = clean(item.pushed_at);
    const pushedMs = pushedAt ? Date.parse(pushedAt) : NaN;
    if (Number.isFinite(pushedMs) && pushedMs > Date.now() + 24 * 60 * 60 * 1000) return [];
    const stars = Number(item.stargazers_count);
    const forks = Number(item.forks_count);
    const issues = Number(item.open_issues_count);
    return [{
      external_record_id: fullName.toLowerCase(),
      source_url: `https://github.com/${fullName}`,
      raw_payload: item,
      normalized_payload: {
        discovery_query: query.trim(),
        lead_category: recordType,
        full_name: fullName,
        description: clean(item.description) || null,
        language: clean(item.language) || null,
        stars: Number.isFinite(stars) && stars >= 0 ? stars : 0,
        forks: Number.isFinite(forks) && forks >= 0 ? forks : 0,
        open_issues: Number.isFinite(issues) && issues >= 0 ? issues : 0,
        pushed_at: pushedAt || null,
        created_at: clean(item.created_at) || null,
        topics: Array.isArray(item.topics) ? item.topics.filter((v) => typeof v === "string").slice(0, 30) : [],
        owner: fullName.split("/")[0],
        archived: false,
        is_fork: false,
        evidence_note: "GitHub repository search result is a discovery lead only. It does not verify a live campaign, grant, accelerator, launchpad, testnet or airdrop. Confirm against official project sources before acceptance.",
      },
    }];
  });
}
