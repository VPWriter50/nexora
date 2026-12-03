const OFFICIAL_FUNDING_SOURCES = Object.freeze([
  { slug: "ethereum-foundation-esp", owner: "Ethereum Foundation", ecosystem: "Ethereum", programme_type: "ecosystem_support", url: "https://esp.ethereum.foundation/" },
  { slug: "solana-foundation-grants", owner: "Solana Foundation", ecosystem: "Solana", programme_type: "grant_programme", url: "https://solana.org/grants-funding" },
  { slug: "arbitrum-foundation-grants", owner: "Arbitrum Foundation", ecosystem: "Arbitrum", programme_type: "grant_programme", url: "https://arbitrum.foundation/grants" },
  { slug: "uniswap-foundation-build", owner: "Uniswap Foundation", ecosystem: "Uniswap", programme_type: "builder_support", url: "https://www.uniswapfoundation.org/build" },
  { slug: "uniswap-foundation-grants", owner: "Uniswap Foundation", ecosystem: "Uniswap", programme_type: "grant_programme", url: "https://www.uniswapfoundation.org/grants" },
  { slug: "stellar-community-fund", owner: "Stellar Development Foundation", ecosystem: "Stellar", programme_type: "community_fund", url: "https://communityfund.stellar.org/awards" },
]);

function decodeEntities(value) {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

function metaContent(html, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp('<meta\\b[^>]*\\bname=["\\']' + escaped + '["\\'][^>]*\\bcontent=["\\']([^"\\']*)["\\'][^>]*>', "i"),
    new RegExp('<meta\\b[^>]*\\bproperty=["\\']' + escaped + '["\\'][^>]*\\bcontent=["\\']([^"\\']*)["\\'][^>]*>', "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return decodeEntities(match[1]).trim().slice(0, 1000);
  }
  return "";
}

/**
 * Parse only metadata from a fixed allowlist of official programme landing pages.
 * The output is always an unverified programme candidate, never an application round.
 */
export function parseOfficialFundingProgrammePage(html, sourceSlug) {
  const source = OFFICIAL_FUNDING_SOURCES.find((item) => item.slug === sourceSlug);
  if (!source) throw new Error("Funding source is not in the official allowlist");
  if (typeof html !== "string" || html.length === 0 || html.length > 2_000_000) {
    throw new Error("Funding programme page is empty or exceeds the parser limit");
  }
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim().slice(0, 240) : "";
  if (!title) throw new Error("Official funding page did not expose a usable title");
  const canonicalMatch = html.match(/<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']+)["'][^>]*>/i);
  if (canonicalMatch) {
    let canonical;
    try { canonical = new URL(decodeEntities(canonicalMatch[1]), source.url); } catch { throw new Error("Invalid canonical URL"); }
    const expected = new URL(source.url);
    if (canonical.protocol !== "https:" || canonical.hostname !== expected.hostname ||
        canonical.pathname.replace(/\/$/, "") !== expected.pathname.replace(/\/$/, "")) {
      throw new Error("Canonical URL does not match the allowlisted official programme page");
    }
  }
  const description = metaContent(html, "description") || metaContent(html, "og:description") || null;
  return [{
    external_record_id: source.slug,
    source_url: source.url,
    raw_payload: { page_title: title, meta_description: description },
    normalized_payload: {
      programme_name: title,
      programme_owner: source.owner,
      ecosystem: source.ecosystem,
      programme_type: source.programme_type,
      official_programme_url: source.url,
      official_application_url: null,
      round_name: null,
      round_url: null,
      status: "unverified",
      deadline_at: null,
      evidence_excerpt: description,
      source_checked_at: new Date().toISOString(),
      review_required: true,
      publication_status: "unpublished",
      verification_note: "Official programme landing-page metadata only. No open round, application URL, deadline, award amount or eligibility is inferred. Human review against the current official application page is required.",
    },
  }];
}

export function officialFundingSourceSlugs() {
  return OFFICIAL_FUNDING_SOURCES.map((source) => source.slug);
}
