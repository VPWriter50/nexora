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
      url.pathname.replace(/\/$/, "").toLowerCase() === `/${parts[0]}/${parts[1]}`.toLowerCase() &&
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
    if (!/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(fullName)) return [];
    if (!safeGitHubRepositoryUrl(clean(item?.html_url), fullName)) return [];
    if (item.archived === true || item.fork === true || item.disabled === true) return [];
    const pushedAt = clean(item.pushed_at);
    const createdAt = clean(item.created_at);
    const pushedMs = pushedAt ? Date.parse(pushedAt) : NaN;
    const createdMs = createdAt ? Date.parse(createdAt) : NaN;
    // Missing dates are allowed for partial upstream fixtures; malformed or future dates are not.
    if ((pushedAt && !Number.isFinite(pushedMs)) || (createdAt && !Number.isFinite(createdMs))) return [];
    if ((Number.isFinite(pushedMs) && pushedMs > Date.now() + 24 * 60 * 60 * 1000) ||
        (Number.isFinite(createdMs) && createdMs > Date.now() + 24 * 60 * 60 * 1000)) return [];
    const safeCount = (value) => {
      if (value === null || value === undefined || value === '') return null;
      const count = Number(value);
      return Number.isSafeInteger(count) && count >= 0 ? count : null;
    };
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
        stars: safeCount(item.stargazers_count),
        forks: safeCount(item.forks_count),
        open_issues: safeCount(item.open_issues_count),
        pushed_at: pushedAt || null,
        created_at: createdAt || null,
        topics: Array.isArray(item.topics) ? item.topics.filter((v) => typeof v === "string").slice(0, 30) : [],
        owner: fullName.split("/")[0],
        archived: false,
        is_fork: false,
        evidence_note: "GitHub repository search result is a discovery lead only. It does not verify a live campaign, grant, accelerator, launchpad, testnet or airdrop. Confirm against official project sources before acceptance.",
      },
    }];
  });
}
