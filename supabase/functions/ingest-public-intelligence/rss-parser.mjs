const FEED_URL = "https://blog.ethereum.org/en/feed.xml";
const FEED_HOST = "blog.ethereum.org";
const MAX_FEED_BYTES = 2 * 1024 * 1024;
const MAX_ITEMS = 200;

function decodeCodePoint(value) {
  if (!Number.isInteger(value) || value < 0 || value > 0x10ffff ||
      (value >= 0xd800 && value <= 0xdfff) ||
      (value < 0x20 && ![0x09, 0x0a, 0x0d].includes(value))) return "\uFFFD";
  return String.fromCodePoint(value);
}

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => decodeCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => decodeCodePoint(Number(dec)))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

function xmlTag(block, tag) {
  const pattern = new RegExp("<(?:[\\w.-]+:)?" + tag + "\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?" + tag + "\\s*>", "i");
  return block.match(pattern)?.[1]?.trim() ?? "";
}

function cleanText(value) {
  return decodeXml(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function safeEntryUrl(value, feedHost) {
  try {
    const url = new URL(value, "https://blog.ethereum.org/");
    if (url.protocol !== "https:" || url.hostname !== feedHost ||
        url.username || url.password || (url.port && url.port !== "443")) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function itemBlocks(xml) {
  return [...xml.matchAll(/<(?:[\w.-]+:)?(item|entry)\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?\1\s*>/gi)]
    .slice(0, MAX_ITEMS).map((match) => match[2]);
}

function atomLink(block) {
  const tags = [...block.matchAll(/<(?:[\w.-]+:)?link\b([^>]*)\/?\s*>/gi)];
  for (const tag of tags) {
    const attrs = tag[1];
    const href = attrs.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] ?? "";
    const rel = attrs.match(/\brel\s*=\s*(["'])(.*?)\1/i)?.[2] ?? "alternate";
    if (href && (rel === "alternate" || rel === "")) return decodeXml(href);
  }
  return "";
}

export function parseEthereumFoundationFeed(xml, feedUrl = FEED_URL, feedCategory = "all") {
  if (typeof xml !== "string" || !xml.trim()) throw new Error("Ethereum Foundation feed was empty");
  if (new TextEncoder().encode(xml).byteLength > MAX_FEED_BYTES) throw new Error("Ethereum Foundation feed exceeded the 2 MiB safety limit");
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) throw new Error("DTD and entity declarations are not accepted");
  if (!/<(?:[\w.-]+:)?(?:rss|feed)\b/i.test(xml)) {
    throw new Error("Ethereum Foundation feed was not recognised as RSS/Atom XML");
  }

  let configuredFeed;
  try {
    configuredFeed = new URL(feedUrl);
  } catch {
    throw new Error("Ethereum Foundation feed URL is invalid");
  }
  const approvedFeedPaths = new Map([
    ["all", "/en/feed.xml"],
    ["protocol", "/en/protocol/feed.xml"],
    ["research-and-development", "/en/research-and-development/feed.xml"],
    ["ecosystem-support-program", "/en/ecosystem-support-program/feed.xml"],
  ]);
  if (configuredFeed.protocol !== "https:" || configuredFeed.hostname !== FEED_HOST ||
      configuredFeed.username || configuredFeed.password || configuredFeed.port ||
      configuredFeed.search || configuredFeed.hash ||
      approvedFeedPaths.get(feedCategory) !== configuredFeed.pathname) {
    throw new Error("Ethereum Foundation feed URL or category is not approved");
  }
  const blocks = itemBlocks(xml);
  if (!blocks.length) throw new Error("Ethereum Foundation feed contained no item/entry records");

  return blocks.flatMap((block) => {
    const title = cleanText(xmlTag(block, "title"));
    const guid = cleanText(xmlTag(block, "guid") || xmlTag(block, "id"));
    const link = cleanText(xmlTag(block, "link")) || atomLink(block) || guid;
    const sourceUrl = safeEntryUrl(link, FEED_HOST);
    if (!title || !sourceUrl) return [];

    const published = cleanText(xmlTag(block, "pubDate") || xmlTag(block, "published") || xmlTag(block, "updated"));
    const description = cleanText(xmlTag(block, "description") || xmlTag(block, "summary") || xmlTag(block, "content"));
    return [{
      // The same article may appear in the root and a category feed. Scope
      // the ingestion key to the feed so concurrent collection cannot discard
      // provenance based on whichever request happens to finish first.
      external_record_id: `${feedCategory}:${(guid || sourceUrl).slice(0, 480)}`,
      source_url: sourceUrl,
      raw_payload: block.slice(0, 100_000),
      normalized_payload: {
        publisher: "Ethereum Foundation",
        source_record_id: (guid || sourceUrl).slice(0, 500),
        feed_category: feedCategory,
        title: title.slice(0, 500),
        published_at: published ? published.slice(0, 100) : null,
        summary: description.slice(0, 3000),
        source_feed: configuredFeed.toString(),
        evidence_note: "Official foundation publication; classify the announcement manually before treating it as a testnet, grant, funding, launch or security event.",
      },
    }];
  });
}


export function parseBitcoinCoreAnnouncementsFeed(xml, feedUrl = "https://bitcoincore.org/en/announcements.xml") {
  if (typeof xml !== "string" || !xml.trim()) throw new Error("Bitcoin Core announcements feed was empty");
  if (new TextEncoder().encode(xml).byteLength > MAX_FEED_BYTES) throw new Error("Bitcoin Core feed exceeded the 2 MiB safety limit");
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) throw new Error("DTD and entity declarations are not accepted");
  if (!/<(?:[\w.-]+:)?(?:rss|feed)\b/i.test(xml)) throw new Error("Bitcoin Core feed was not recognised as RSS/Atom XML");
  let configuredFeed;
  try { configuredFeed = new URL(feedUrl); } catch { throw new Error("Bitcoin Core feed URL is invalid"); }
  if (configuredFeed.protocol !== "https:" || configuredFeed.hostname !== "bitcoincore.org" ||
      configuredFeed.pathname !== "/en/announcements.xml" || configuredFeed.username ||
      configuredFeed.password || configuredFeed.port || configuredFeed.search || configuredFeed.hash) {
    throw new Error("Bitcoin Core feed URL is not approved");
  }
  const blocks = itemBlocks(xml);
  if (!blocks.length) throw new Error("Bitcoin Core feed contained no item/entry records");
  return blocks.flatMap((block) => {
    const title = cleanText(xmlTag(block, "title"));
    const guid = cleanText(xmlTag(block, "guid") || xmlTag(block, "id"));
    const link = cleanText(xmlTag(block, "link")) || atomLink(block) || guid;
    const sourceUrl = safeEntryUrl(link, "bitcoincore.org");
    if (!title || !sourceUrl) return [];
    const published = cleanText(xmlTag(block, "pubDate") || xmlTag(block, "published") || xmlTag(block, "updated"));
    const description = cleanText(xmlTag(block, "description") || xmlTag(block, "summary") || xmlTag(block, "content"));
    return [{
      external_record_id: "security-and-release:" + (guid || sourceUrl).slice(0, 480),
      source_url: sourceUrl,
      raw_payload: block.slice(0, 100_000),
      normalized_payload: {
        publisher: "Bitcoin Core",
        source_record_id: (guid || sourceUrl).slice(0, 500),
        feed_category: "security-and-release-announcements",
        title: title.slice(0, 500),
        published_at: published ? published.slice(0, 100) : null,
        summary: description.slice(0, 3000),
        source_feed: configuredFeed.toString(),
        evidence_note: "Official Bitcoin Core security/release announcement feed; verify the release or security claim against the original announcement before classification or publication.",
      },
    }];
  });
}
