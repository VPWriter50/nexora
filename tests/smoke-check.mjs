import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyManualExport } from '../scripts/verify-manual-export.mjs';
import assert from 'node:assert/strict';
import { parseEthereumFoundationFeed, parseBitcoinCoreAnnouncementsFeed } from '../supabase/functions/ingest-public-intelligence/rss-parser.mjs';
import { parseSolidityKnownBugs } from '../supabase/functions/ingest-public-intelligence/solidity-bugs.mjs';
import { parseSolidityVersionBugIndex } from '../supabase/functions/ingest-public-intelligence/solidity-version-index.mjs';
import { assessSolidityCompilerExposure } from '../web/solidity-exposure.mjs';
import { normalizeSourcifyContractResponse } from '../web/sourcify-contract.mjs';
import { analyzeProxySignals, EIP1967_SLOTS } from '../web/proxy-intelligence.mjs';
import { parseSolidityKnownBugs as parseBrowserSolidityBugs, parseSolidityVersionBugIndex as parseBrowserSolidityIndex } from '../web/solidity-catalogue.mjs';
import { getText, getJson, MAX_TEXT_RESPONSE_BYTES } from '../supabase/functions/ingest-public-intelligence/http-client.mjs';
import { normalizePrimaryEvidenceUrl } from '../web/evidence-url.mjs';
import { parseFrankfurterRates } from '../supabase/functions/ingest-public-intelligence/frankfurter.mjs';
import { parseBybitSpotTickers, parseOkxSpotTickers } from '../supabase/functions/ingest-public-intelligence/exchange-tickers.mjs';
import { summarizeProviderHealth } from '../supabase/functions/ingest-public-intelligence/provider-health.mjs';
import { buildCrossExchangeComparisons } from '../web/market-comparison.mjs';
import { parseGitHubRepositorySearch } from '../supabase/functions/ingest-public-intelligence/github-discovery.mjs';
import { parseOfficialFundingProgrammePage, officialFundingSourceSlugs } from '../supabase/functions/ingest-public-intelligence/funding-programmes.mjs';

const sqlFixture = readFileSync(new URL('./sql-fixture.sql', import.meta.url), 'utf8');
const sqlAssertions = readFileSync(new URL('./sql-migration-assertions.sql', import.meta.url), 'utf8');
const workflow = readFileSync(new URL('../.github/workflows/nexora-smoke.yml', import.meta.url), 'utf8');
const home = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const research = readFileSync(new URL('../web/research.html', import.meta.url), 'utf8');
const portfolio = readFileSync(new URL('../web/portfolio.html', import.meta.url), 'utf8');
const workspace = readFileSync(new URL('../web/watchlists.html', import.meta.url), 'utf8');
const ingestionDesk = readFileSync(new URL('../web/ingestion.html', import.meta.url), 'utf8');
const contractDesk = readFileSync(new URL('../web/contracts.html', import.meta.url), 'utf8');
const cryptoToolsPage = readFileSync(new URL('../web/crypto-tools.html', import.meta.url), 'utf8');
const cryptoToolsModule = readFileSync(new URL('../web/crypto-tools.mjs', import.meta.url), 'utf8');
const providerReview = readFileSync(new URL('../web/provider-review.html', import.meta.url), 'utf8');
const marketComparisonModule = readFileSync(new URL('../web/market-comparison.mjs', import.meta.url), 'utf8');
const releaseGate = readFileSync(new URL('../docs/RELEASE-GATE-CHECKLIST.md', import.meta.url), 'utf8');
const productionAudit = readFileSync(new URL('../docs/PRODUCTION-READ-ONLY-AUDIT.sql', import.meta.url), 'utf8');
const sharedUiCss = readFileSync(new URL('../web/nexora-ui.css', import.meta.url), 'utf8');
const proxyModule = readFileSync(new URL('../web/proxy-intelligence.mjs', import.meta.url), 'utf8');
const solidityBrowserModule = readFileSync(new URL('../web/solidity-catalogue.mjs', import.meta.url), 'utf8');
const contractLookupWorker = readFileSync(new URL('../supabase/functions/lookup-verified-contract/index.ts', import.meta.url), 'utf8');
const ingestionWorker = readFileSync(new URL('../supabase/functions/ingest-public-intelligence/index.ts', import.meta.url), 'utf8');
const workspaceSql = readFileSync(new URL('../supabase/proposed/user-workspace.sql', import.meta.url), 'utf8');
const alertSql = readFileSync(new URL('../supabase/proposed/alert-notifications.sql', import.meta.url), 'utf8');
const alertWorker = readFileSync(new URL('../supabase/functions/evaluate-alerts/index.ts', import.meta.url), 'utf8');
const ingestionSql = readFileSync(new URL('../supabase/proposed/intelligence-ingestion.sql', import.meta.url), 'utf8');
const sourceCatalogue = readFileSync(new URL('../docs/DATA-SOURCE-CATALOGUE.md', import.meta.url), 'utf8');
const providerHealthModule = readFileSync(new URL('../supabase/functions/ingest-public-intelligence/provider-health.mjs', import.meta.url), 'utf8');
const githubDiscoveryModule = readFileSync(new URL('../supabase/functions/ingest-public-intelligence/github-discovery.mjs', import.meta.url), 'utf8');

const webHtmlFiles = [
  '../web/contracts.html', '../web/crypto-tools.html', '../web/index.html',
  '../web/ingestion.html', '../web/portfolio.html', '../web/provider-review.html',
  '../web/research.html', '../web/watchlists.html'
];
for (const relativePage of webHtmlFiles) {
  const pageUrl = new URL(relativePage, import.meta.url);
  const html = readFileSync(pageUrl, 'utf8');
  const referencePattern = /(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  for (const match of html.matchAll(referencePattern)) {
    const reference = match[1].trim();
    if (!reference || /^(?:https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(reference)) continue;
    const target = new URL(reference, pageUrl);
    if (target.protocol === 'file:') {
      target.hash = '';
      target.search = '';
      assert.ok(existsSync(target), `Broken local HTML asset/link in ${relativePage}: ${reference}`);
    }
  }
}
const rssParser = readFileSync(new URL('../supabase/functions/ingest-public-intelligence/rss-parser.mjs', import.meta.url), 'utf8');
const httpClient = readFileSync(new URL('../supabase/functions/ingest-public-intelligence/http-client.mjs', import.meta.url), 'utf8');

for (const token of [
  "createClient", "tokens", "ecosystems", "token_market_snapshots",
  "ecosystem_metrics_snapshots", "projects", "market-search",
  "ecosystem-search", "project-search", "const esc=", "research.html", "portfolio.html"
]) assert.ok(home.includes(token), `Missing dashboard feature: ${token}`);

assert.ok(home.includes('sb_publishable_'), 'Expected public publishable key');
for (const token of ['alert_notifications', 'notification-list', 'data-read-notification', 'Mark read', 'No email or push delivery'])
  assert.ok(workspace.includes(token), `Missing in-app notification UI: ${token}`);
for (const token of ['create table if not exists public.alert_notifications', 'enable row level security', 'Users read own alert notifications', 'Users mark own alert notifications read', 'grant update (read_at)', 'alert_notifications_rule_event_unique'])
  assert.ok(alertSql.includes(token), `Missing notification SQL safeguard: ${token}`);
for (const token of ['isServiceRole', 'price_threshold', 'token_unlock', 'verification_status', 'alert_notifications', 'ignoreDuplicates', 'daysAhead', 'isFreshSnapshot', 'max_snapshot_age_hours', 'fetchAllPages', 'rules_truncated', 'unlock_rows_truncated'])
  assert.ok(alertWorker.includes(token), `Missing alert evaluator capability: ${token}`);
for (const html of [home, research, portfolio, workspace, ingestionDesk]) {
  assert.ok(!/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(html), 'Privileged server key must never appear in browser code');
  const openTag = '<script type="module">';
  const start = html.indexOf(openTag);
  const end = html.indexOf('</script>', start);
  assert.ok(start >= 0 && end > start, 'Expected module script');
  const moduleSource = html.slice(start + openTag.length, end);
  const compilable = moduleSource.replace(/^import\s+.*?;\s*/gm, '');
  assert.doesNotThrow(() => new Function(compilable), 'Browser module JavaScript must parse');
}

for (const token of [
  "signInWithOtp", "nexora_my_roles", "research_sources",
  "evidence", "research_reports", "campaigns",
  "verification_status:'unverified'", "publication_status:'draft'", "const safeUrl="
]) assert.ok(research.includes(token), `Missing research workflow feature: ${token}`);

for (const token of [
  "signInWithOtp", "nexora_my_roles", "project-form", "funding-form",
  "investor-form", "unlock-form", "funding_rounds", "token_unlocks",
  "const safeUrl="
]) assert.ok(portfolio.includes(token), `Missing portfolio workflow feature: ${token}`);


for (const token of [
  "signInWithOtp", "watchlists", "alert_rules", "target-type",
  "Delivery is not active yet"
]) assert.ok(workspace.includes(token), `Missing personal workspace feature: ${token}`);

for (const token of [
  "create table if not exists public.watchlists",
  "create table if not exists public.alert_rules",
  "Users manage own watchlists",
  "Users manage own alert rules",
  "auth.uid()"
]) assert.ok(workspaceSql.includes(token), `Missing owner-scoped workspace SQL: ${token}`);

for (const path of [
  '../supabase/functions/sync-coingecko-markets/index.ts',
  '../supabase/functions/sync-defillama-chains/index.ts',
  '../supabase/functions/ingest-public-intelligence/index.ts'
]) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.ok(source.includes('claims.role === "service_role"'), 'Ingestion function must require service_role JWT claim');
  assert.ok(source.includes('authorization.replace(/^Bearer\\s+/i'), 'Ingestion function must parse the standard Bearer header');
  assert.ok(source.includes('Forbidden:'), 'Ingestion function must reject ordinary users');
}

for (const token of ['nexora_my_roles', 'ingestion_runs', 'ingestion_records', 'Accept for enrichment', 'No public record was created', 'canWrite()', 'roles=userRoles']) assert.ok(ingestionDesk.includes(token), `Missing ingestion review capability: ${token}`);
for (const token of ["possibleMatches", "Exact name/slug", "Exact contract address", "from('projects')", "from('tokens')", "Possible existing entities — review before creating", "observationHistory", "Changed since previous observation", "History: unchanged from previous loaded observation", "projects=[],tokens=[]", "githubRepoIdentity", "Exact GitHub repository URL", "github.com"])
  assert.ok(ingestionDesk.includes(token), `Missing conservative entity-resolution hint: ${token}`);
assert.ok(ingestionDesk.includes('id="severity"'), 'Ingestion inbox must expose severity filtering');
for (const token of [
  'fundingSources',
  'official_funding_programme_candidate',
  'data-funding-draft',
  'funding_programmes',
  'source_slug:record.external_record_id',
  "db.from('funding_programmes').insert(",
  'official_programme_url:url',
  'Human verification and rights review are still required',
  'Only approved analysts or admins can create programme drafts'
]) assert.ok(ingestionDesk.includes(token), `Missing staff-only private funding draft workflow: ${token}`);
assert.ok(
  ingestionDesk.includes("if(!record||record.record_type!=='official_funding_programme_candidate'||fundingSources[record.external_record_id]!==record.source_url)"),
  'Funding draft creation must reject non-allowlisted source candidates'
);
for (const token of [
  'Funding programme rounds',
  'funding_opportunity_rounds',
  'funding-round-create',
  'Save unverified round draft',
  'data-verify-round',
  'Save verified review (keep unpublished)',
  'data-review-programme',
  'data-publish-programme',
  'terms_review_evidence_url',
  'display_rights_evidence_url',
  'terms_review_notes',
  'display_rights_notes',
  'Save programme review (keep unpublished)',
  'Publication locked until source verification, terms approval and display-rights approval',
  'Programme published after all source, terms and display-rights gates passed',
  'Terms approval requires an official HTTPS evidence URL',
  'Display-rights approval requires an official HTTPS evidence URL',
  'source_checked_at:new Date().toISOString()',
  "verification_status:'verified'",
  'reviewed_by:session.user.id',
  'official_application_url:applicationUrl',
  'Round URL must belong to the programme owner domain',
  'Application URL must be on the programme owner domain',
  'Only approved analysts or admins can verify funding rounds',
  'It remains unpublished'
]) assert.ok(ingestionDesk.includes(token), `Missing evidence-backed funding-round review safeguard: ${token}`);
assert.ok(
  ingestionDesk.includes("if(!['open','paused','closed','ended'].includes(status))"),
  'Funding round verification must require an explicit source-confirmed lifecycle status'
);
assert.ok(
  ingestionDesk.includes("create.hidden=!canWrite()"),
  'Funding round creation must be restricted to analyst/admin roles'
);


assert.ok(ingestionDesk.includes("n.severity||''"), 'Candidate cards must display source severity when supplied');
assert.ok(ingestionDesk.includes("sv==='unknown'"), 'Severity filter must allow unrated candidates');

const securityMigration = readFileSync(new URL('../supabase/proposed/security-hardening.sql', import.meta.url), 'utf8');
for (const token of [
  'revoke all privileges on all tables in schema public from anon, authenticated',
  'revoke all privileges on all sequences in schema public from anon, authenticated',
  'revoke execute on all functions in schema public from PUBLIC, anon, authenticated',
  'alter default privileges for role postgres in schema public',
  'alter default privileges for role supabase_admin in schema public'
]) assert.ok(securityMigration.includes(token), 'Security hardening migration is missing a client privilege boundary: '+token);
assert.ok(securityMigration.includes('alter default privileges for role postgres\n  revoke execute on functions from PUBLIC, anon, authenticated'), 'Postgres global function defaults must remove EXECUTE');
const securityPostflight = readFileSync(new URL('../supabase/proposed/security-postflight.sql', import.meta.url), 'utf8');
assert.ok(securityPostflight.includes("has_schema_privilege(r.rolname,'public','CREATE')"), 'Security postflight must report public schema CREATE grants');
assert.ok(!/\b(insert|update|delete|alter|drop|create|grant|revoke|truncate)\s/i.test(securityPostflight.replace(/--.*$/gm,'')), 'Security postflight must remain read-only');
const fundingMigration = readFileSync(new URL('../supabase/proposed/funding-opportunities.sql', import.meta.url), 'utf8');
for (const token of [
  'terms_review_evidence_url',
  'terms_review_notes',
  'display_rights_evidence_url',
  'display_rights_notes',
  'funding_programmes_publish_gate',
  "length(btrim(coalesce(evidence_excerpt,''))) >= 20",
  "length(btrim(coalesce(terms_review_notes,''))) >= 20",
  "length(btrim(coalesce(display_rights_notes,''))) >= 20",
  "publication_status <> 'published'"
]) assert.ok(fundingMigration.includes(token), `Funding migration is missing a publication evidence gate: ${token}`);
const ingestion = readFileSync(new URL('../supabase/functions/ingest-public-intelligence/index.ts', import.meta.url), 'utf8');
const providerBlock = ingestion.slice(ingestion.indexOf('const providers = ['), ingestion.indexOf('  try {', ingestion.indexOf('const providers = [')));
for (const column of ['provider_type:', 'website_url:', 'api_documentation_url:', 'access_type:', 'attribution_required:'])
  assert.ok(providerBlock.includes(column), `Provider upsert must match the live data_providers schema: ${column}`);

for (const token of [
  'https://api.llama.fi/protocols', 'https://api.llama.fi/v2/chains',
  'https://stablecoins.llama.fi/stablecoins', 'https://api.llama.fi/overview/dexs', 'https://api.llama.fi/overview/options',
  'https://api.llama.fi/overview/open-interest', 'https://api.llama.fi/overview/fees',
  'https://chainid.network/chains.json', 'evm_testnet_registry', 'lifecycle_state_source', 'lifecycle_state_note',
  'api.github.com/search/repositories', 'api.github.com/repos/${repository}/releases?per_page=10', 'github_release', 'githubSecurityAdvisoryTasks', 'api.github.com/advisories?type=reviewed', 'per_page=100&page=${page}', 'pip: 2', 'nuget: 2', 'composer: 2', 'rubygems: 2', 'erlang: 2', 'pub: 2', 'swift: 2', 'github_security_advisory', 'GHSA-', 'GitHub-reviewed open-source dependency advisory', 'https://blog.ethereum.org/en/feed.xml', 'https://blog.ethereum.org/en/protocol/feed.xml', 'https://blog.ethereum.org/en/research-and-development/feed.xml', 'https://blog.ethereum.org/en/ecosystem-support-program/feed.xml', 'https://bitcoincore.org/en/announcements.xml', 'bitcoin-core-announcements', 'official_project_announcement', 'solidity-known-bugs', 'compiler_vulnerability_reference', 'solidity-known-bugs', 'compiler_vulnerability_reference', 'https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs.json', 'getText(task.endpoint, extraHeaders)', 'blog.ethereum.org', 'parseEthereumFoundationFeed', 'ethereum/go-ethereum', 'bitcoin/bitcoin', 'solana-labs/solana', 'testnet blockchain', 'airdrop crypto', 'topic:depin', 'topic:real-world-assets', 'blockchain grants', 'web3 ecosystem grants', 'web3 accelerator', 'crypto hackathon', 'https://api.alternative.me/fng/?limit=1&format=json',
  'mempool.space/api/v1/fees/recommended', 'data-api.binance.vision/api/v3/ticker/24hr',
  'api.kraken.com/0/public/Ticker',
  'ENABLE_DEXSCREENER_DISCOVERY', 'ENABLE_GECKOTERMINAL_DISCOVERY', 'ENABLE_MEMPOOL_DISCOVERY',
  'ENABLE_BINANCE_MARKET_DISCOVERY', 'ENABLE_KRAKEN_MARKET_DISCOVERY',
  'processing_status: "pending"', 'market_sentiment_snapshots', 'Data from alternative.me', 'rpc_endpoints_unverified', 'source_license: "MIT"', 'source_license_notice', 'typeof entry === "string"', 'candidate_collection_only',
  'run_id,provider_id,record_type,external_record_id', 'mapWithConcurrency(tasks', 'mapWithConcurrency(jobs, MAX_CONCURRENT_PROVIDERS', 'MAX_PROVIDER_CONCURRENCY', 'mapWithConcurrency', 'verifiedSourceUrl.protocol !== "https:"', 'Evidence URL must use HTTPS without embedded credentials',
  'No projects, tokens, opportunities or public claims are auto-published'
]) assert.ok(ingestion.includes(token), `Missing ingestion pipeline capability: ${token}`);
for (const token of ['CDATA', 'DOCTYPE', 'MAX_FEED_BYTES', 'MAX_ITEMS', 'blog.ethereum.org', 'bitcoincore.org', 'parseEthereumFoundationFeed', 'parseBitcoinCoreAnnouncementsFeed', 'source_feed', 'evidence_note'])
  assert.ok(rssParser.includes(token), `Missing RSS parser safeguard or mapping: ${token}`);

for (const token of ['AbortSignal.timeout(20_000)', 'MAX_TEXT_RESPONSE_BYTES', 'MAX_JSON_RESPONSE_BYTES', 'fetchWithRetry', 'readBoundedText', 'Response exceeded the', 'retry-after', 'retryAfterMs > 5000'])
  assert.ok(httpClient.includes(token), `Missing bounded HTTP client safeguard: ${token}`);

let retryCalls = 0;
const transientFetcher = async () => {
  retryCalls++;
  return retryCalls === 1 ? new Response('temporary failure', { status: 503 }) : new Response('feed body', { status: 200 });
};
assert.equal(await getText('https://example.test/feed.xml', {}, transientFetcher, async () => {}), 'feed body');
assert.equal(retryCalls, 2, 'HTTP client should retry a transient 503 once before success');

let limitedCalls = 0;
const limitedFetcher = async () => {
  limitedCalls++;
  return new Response('rate limited', { status: 429, headers: { 'retry-after': '10' } });
};
await assert.rejects(() => getText('https://example.test/feed.xml', {}, limitedFetcher, async () => {}), /retry-after=10/);
assert.equal(limitedCalls, 1, 'HTTP client must not retry before a long Retry-After window');
let dateLimitedCalls = 0;
const dateLimitedFetcher = async () => {
  dateLimitedCalls++;
  return new Response('rate limited', { status: 429, headers: { 'retry-after': new Date(Date.now() + 10_000).toUTCString() } });
};
await assert.rejects(() => getText('https://example.test/feed.xml', {}, dateLimitedFetcher, async () => {}), /retry-after=/);
assert.equal(dateLimitedCalls, 1, 'HTTP client must honor HTTP-date Retry-After values too');


const oversizedFetcher = async () => new Response('x'.repeat(MAX_TEXT_RESPONSE_BYTES + 1));
await assert.rejects(() => getText('https://example.test/large.xml', {}, oversizedFetcher, async () => {}), /safety limit/);

const jsonFetcher = async () => new Response('{"ok":true,"count":3}', { status: 200 });
assert.deepEqual(await getJson('https://example.test/data.json', {}, jsonFetcher, async () => {}), { ok: true, count: 3 });

const rssFixture = `<?xml version="1.0"?><rss version="2.0"><channel><item><title><![CDATA[Research &amp; Development]]></title><guid>ef:post:1</guid><link>https://blog.ethereum.org/2026/12/example</link><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;A &amp; B&lt;/p&gt;</description></item><item><title>External impostor</title><guid>bad</guid><link>https://evil.example/post</link></item><item><title>Insecure link</title><link>http://blog.ethereum.org/post</link></item></channel></rss>`;
const rssItems = parseEthereumFoundationFeed(rssFixture);
assert.equal(rssItems.length, 1, 'RSS parser must reject non-HTTPS and off-domain links');
assert.equal(rssItems[0].external_record_id, 'all:ef:post:1');
assert.equal(rssItems[0].normalized_payload.source_record_id, 'ef:post:1');
assert.equal(rssItems[0].source_url, 'https://blog.ethereum.org/2026/12/example');
assert.equal(rssItems[0].normalized_payload.title, 'Research & Development');
assert.equal(rssItems[0].normalized_payload.summary, 'A & B');
assert.equal(rssItems[0].normalized_payload.publisher, 'Ethereum Foundation');
assert.equal(rssItems[0].normalized_payload.feed_category, 'all');
assert.equal(rssItems[0].normalized_payload.source_feed, 'https://blog.ethereum.org/en/feed.xml');
const protocolItems = parseEthereumFoundationFeed(rssFixture, 'https://blog.ethereum.org/en/protocol/feed.xml', 'protocol');
assert.equal(protocolItems[0].external_record_id, 'protocol:ef:post:1');
assert.equal(protocolItems[0].normalized_payload.source_record_id, 'ef:post:1');
assert.equal(protocolItems[0].normalized_payload.feed_category, 'protocol');
assert.equal(protocolItems[0].normalized_payload.source_feed, 'https://blog.ethereum.org/en/protocol/feed.xml');
assert.throws(() => parseEthereumFoundationFeed(rssFixture, 'https://attacker.example/feed.xml', 'protocol'), /not approved/);
assert.throws(() => parseEthereumFoundationFeed(rssFixture, 'https://blog.ethereum.org/en/feed.xml?redirect=1', 'all'), /not approved/);
assert.throws(() => parseEthereumFoundationFeed(rssFixture, 'https://blog.ethereum.org/en/feed.xml', 'unreviewed'), /not approved/);
assert.throws(() => parseEthereumFoundationFeed(rssFixture, 'https://blog.ethereum.org/en/unreviewed/feed.xml', 'protocol'), /not approved/);
assert.throws(() => parseEthereumFoundationFeed(rssFixture, 'https://blog.ethereum.org/en/feed.xml', 'protocol'), /not approved/);
assert.throws(() => parseEthereumFoundationFeed(rssFixture, 'https://blog.ethereum.org/en/protocol/feed.xml', 'all'), /not approved/);

const atomFixture = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom announcement</title><id>https://blog.ethereum.org/atom-entry</id><link rel="self" href="https://blog.ethereum.org/self"/><link rel="alternate" href="https://blog.ethereum.org/atom-entry"/><updated>2026-12-01T12:00:00Z</updated><summary>Atom summary</summary></entry></feed>`;
const namespacedAtomRecords = parseEthereumFoundationFeed(atomFixture);
assert.equal(namespacedAtomRecords.length, 1, 'Atom parser must select the alternate entry link');
assert.equal(namespacedAtomRecords[0].source_url, 'https://blog.ethereum.org/atom-entry');
assert.equal(namespacedAtomRecords[0].normalized_payload.title, 'Atom announcement');

const rejectedUrlFixture = `<rss><channel><item><title>Lookalike host</title><link>https://blog.ethereum.org.attacker.example/post</link></item><item><title>Credential URL</title><link>https://user:secret@blog.ethereum.org/post</link></item></channel></rss>`;
assert.equal(parseEthereumFoundationFeed(rejectedUrlFixture).length, 0, 'Parser must reject lookalike hosts and credential-bearing URLs');


const bitcoinAnnouncementFixture = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <item><title>Bitcoin Core security announcement</title><guid>bitcoin-core:security:2026-12</guid><link>https://bitcoincore.org/en/announcements/2026-12/</link><pubDate>Wed, 02 Dec 2026 10:00:00 GMT</pubDate><description>Official security and release notice</description></item>
  <item><title>External impostor</title><guid>impostor</guid><link>https://evil.example/announcement</link></item>
</channel></rss>`;
const bitcoinAnnouncementRecords = parseBitcoinCoreAnnouncementsFeed(bitcoinAnnouncementFixture);
assert.equal(bitcoinAnnouncementRecords.length, 1, 'Bitcoin Core feed must reject non-official entry URLs');
assert.equal(bitcoinAnnouncementRecords[0].normalized_payload.publisher, 'Bitcoin Core');
assert.equal(bitcoinAnnouncementRecords[0].normalized_payload.feed_category, 'security-and-release-announcements');
assert.equal(bitcoinAnnouncementRecords[0].normalized_payload.source_feed, 'https://bitcoincore.org/en/announcements.xml');
assert.equal(bitcoinAnnouncementRecords[0].source_url, 'https://bitcoincore.org/en/announcements/2026-12/');
assert.throws(() => parseBitcoinCoreAnnouncementsFeed('<rss><channel><item><title>x</title><link>https://bitcoincore.org/x</link></item></channel></rss>', 'https://bitcoincore.org/en/announcements.xml?mirror=1'), /not approved/, 'Reject feed URL query variations');
assert.throws(() => parseBitcoinCoreAnnouncementsFeed('<rss><channel/></rss>'), /no item\/entry/, 'Reject empty Bitcoin Core feeds');


const solidityBugFixture = [
  { uid: "SOL-2026-8", name: "StorageCopyCorruption", summary: "Recursive storage struct copies could corrupt data.", description: "Detailed official compiler bug description.", introduced: "0.8.13", fixed: "0.8.39", publish: "2026-11-19", severity: "medium", conditions: { viaIR: true, optimizer: false, ignored: "unsafe" }, link: "https://blog.soliditylang.org/2026/11/19/example/" },
  { uid: "SOL-2026-8", name: "StorageCopyCorruption", summary: "Recursive storage struct copies could corrupt data.", introduced: "0.4.9", fixed: "0.8.39", severity: "medium", conditions: { viaIR: false } },
  { uid: "bad", name: "Invalid", summary: "Should be skipped", severity: "critical" },
  { uid: "SOL-2026-9", name: "ExternalLink", summary: "Safe fallback URL", severity: "low", link: "https://attacker.example/fake" },
  { uid: "SOL-2026-10", name: "Duplicate", summary: "Duplicate identity", severity: "low" },
  { uid: "SOL-2026-10", name: "Duplicate", summary: "Duplicate identity", severity: "low" }
];
const solidityBugRecords = parseSolidityKnownBugs(solidityBugFixture);
assert.equal(solidityBugRecords.length, 4, "Solidity parser must retain valid distinct compiler bug entries and skip invalid/duplicate rows");
assert.equal(solidityBugRecords[0].record_type, undefined, "Parser output remains a source-normalized record before candidate mapping");
assert.equal(solidityBugRecords[0].normalized_payload.compiler, "solc");
assert.equal(solidityBugRecords[0].normalized_payload.vulnerability_id, "SOL-2026-8");
assert.equal(solidityBugRecords[0].normalized_payload.conditions.viaIR, true);
assert.equal(solidityBugRecords[0].normalized_payload.conditions.ignored, undefined, "Unknown trigger fields must be discarded");
assert.equal(solidityBugRecords[0].source_url, "https://blog.soliditylang.org/2026/11/19/example/");
assert.equal(solidityBugRecords[1].external_record_id.includes("0.4.9"), true, "Distinct affected-version records must retain separate identities");
assert.equal(solidityBugRecords[2].source_url, "https://docs.soliditylang.org/en/develop/bugs.html", "Untrusted links must fall back to the official catalogue page");
assert.throws(() => parseSolidityKnownBugs({}, "https://raw.githubusercontent.com/attacker/solidity/develop/docs/bugs.json"), /non-empty array/);
assert.throws(() => parseSolidityKnownBugs(solidityBugFixture, "https://raw.githubusercontent.com/attacker/solidity/develop/docs/bugs.json"), /not approved/);
assert.throws(() => parseSolidityKnownBugs(Array.from({ length: 501 }, () => solidityBugFixture[0])), /500-entry/);


const solidityVersionFixture = {
  "0.8.39": { released: "2025-08-05", bugs: ["StorageCopyCorruption", "MemoryArrayBug", "StorageCopyCorruption"] },
  "0.8.38": { released: "2025-07-01", bugs: ["MemoryArrayBug"] },
  "not-a-version": { released: "2025-01-01", bugs: ["Ignored"] },
  "0.8.37": { released: "bad-date", bugs: ["GoodName", "../unsafe", "bad name"] },
  "0.8.36": { released: "2025-06-01", bugs: [] }
};
const solidityVersionRecords = parseSolidityVersionBugIndex(solidityVersionFixture);
assert.equal(solidityVersionRecords.length, 3, "Solidity version index must retain only valid version entries with known bug names");
assert.equal(solidityVersionRecords[0].external_record_id, "solc-version:0.8.39");
assert.equal(solidityVersionRecords[0].normalized_payload.known_bug_count, 2, "Duplicate bug names must be removed");
assert.deepEqual(solidityVersionRecords[0].normalized_payload.known_bug_names, ["StorageCopyCorruption", "MemoryArrayBug"]);
assert.equal(solidityVersionRecords[0].normalized_payload.release_date, "2025-08-05");
assert.equal(solidityVersionRecords[2].normalized_payload.release_date, null, "Invalid release dates must not be trusted");
assert.equal(solidityVersionRecords[2].normalized_payload.known_bug_names.includes("../unsafe"), false);
assert.throws(() => parseSolidityVersionBugIndex([], "https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs_by_version.json"), /not an object/);
assert.throws(() => parseSolidityVersionBugIndex(solidityVersionFixture, "https://raw.githubusercontent.com/attacker/solidity/develop/docs/bugs_by_version.json"), /not approved/);
assert.throws(() => parseSolidityVersionBugIndex(Object.fromEntries(Array.from({ length: 251 }, (_, i) => [`0.1.${i}`, { bugs: ["KnownBug"] }])), "https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs_by_version.json"), /250-version/);


const compilerBugCatalogue = [
  { uid: "SOL-TEST-1", name: "OptimizerSensitiveBug", severity: "medium", introduced: "0.8.10", fixed: "0.8.20", conditions: { optimizer: true, viaIR: false }, link: "https://blog.soliditylang.org/example/" },
  { uid: "SOL-TEST-2", name: "IROnlyBug", severity: "high", introduced: "0.8.12", fixed: "0.8.25", conditions: { viaIR: true } },
  { uid: "SOL-TEST-3", name: "UnconditionalBug", severity: "low", introduced: "0.8.0", fixed: "0.8.30", conditions: {} },
  { uid: "SOL-TEST-4", name: "AbiCoderUnknown", severity: "medium", introduced: "0.8.0", fixed: "0.8.30", conditions: { ABIEncoderV2: false } }
];
const verifiedCompilerMetadata = {
  compiler: "solc", version: "0.8.18", verified: true,
  evidence_url: "https://etherscan.io/address/0x0000000000000000000000000000000000000001#code",
  optimizer: true, viaIR: false
};
const compilerAssessment = assessSolidityCompilerExposure({
  metadata: verifiedCompilerMetadata,
  bugs: compilerBugCatalogue,
  versionIndex: { "0.8.18": { bugs: ["OptimizerSensitiveBug", "UnconditionalBug"] } }
});
assert.equal(compilerAssessment.status, "potential_compiler_bug_review");
assert.equal(compilerAssessment.candidate_count, 2);
assert.equal(compilerAssessment.candidates[0].status, "potential_compiler_bug_review");
assert.equal(compilerAssessment.candidates[1].bug_name, "UnconditionalBug");
assert.equal(compilerAssessment.disclaimer.includes("not a vulnerability finding"), true);
const incompleteAssessment = assessSolidityCompilerExposure({
  metadata: { ...verifiedCompilerMetadata, optimizer: undefined },
  bugs: compilerBugCatalogue
});
assert.equal(incompleteAssessment.candidates.find(x => x.bug_name === "OptimizerSensitiveBug").status, "metadata_incomplete");
assert.equal(incompleteAssessment.status, "review_metadata_incomplete");
const mismatchAssessment = assessSolidityCompilerExposure({
  metadata: { ...verifiedCompilerMetadata, optimizer: false, viaIR: true },
  bugs: compilerBugCatalogue
});
assert.equal(mismatchAssessment.candidates.some(x => x.bug_name === "OptimizerSensitiveBug"), false);
assert.equal(mismatchAssessment.candidates.some(x => x.bug_name === "IROnlyBug"), true);
assert.throws(() => assessSolidityCompilerExposure({ metadata: { ...verifiedCompilerMetadata, verified: false }, bugs: compilerBugCatalogue }), /must be marked verified/);
assert.throws(() => assessSolidityCompilerExposure({ metadata: { ...verifiedCompilerMetadata, evidence_url: "http://example.com" }, bugs: compilerBugCatalogue }), /HTTPS evidence/);
assert.throws(() => assessSolidityCompilerExposure({ metadata: { ...verifiedCompilerMetadata, version: "latest" }, bugs: compilerBugCatalogue }), /stable numeric/);
assert.throws(() => assessSolidityCompilerExposure({ metadata: { ...verifiedCompilerMetadata, compiler: "vyper" }, bugs: compilerBugCatalogue }), /Only Solidity/);


const sourcifyContractFixture = {
  match: "exact_match", runtimeMatch: "exact_match", creationMatch: "match",
  chainId: "1", address: "0x0000000000000000000000000000000000000001",
  verifiedAt: "2026-12-01T12:00:00Z",
  compilation: {
    language: "Solidity", compiler: "solc", compilerVersion: "0.8.18+commit.87f61d96",
    name: "Vault", fullyQualifiedName: "contracts/Vault.sol:Vault",
    compilerSettings: { optimizer: { enabled: true, details: { yul: true } }, viaIR: false, evmVersion: "paris" }
  },
  metadata: { language: "Solidity", settings: { optimizer: { enabled: true } } }
};
const normalizedSourcify = normalizeSourcifyContractResponse(sourcifyContractFixture, {
  chainId: "1", address: "0x0000000000000000000000000000000000000001"
});
assert.equal(normalizedSourcify.status, "verified_solidity");
assert.equal(normalizedSourcify.version, "0.8.18");
assert.equal(normalizedSourcify.verified, true);
assert.equal(normalizedSourcify.optimizer, true);
assert.equal(normalizedSourcify.yulOptimizer, true);
assert.equal(normalizedSourcify.viaIR, false);
assert.equal(normalizedSourcify.evmVersion, "paris");
assert.equal(normalizedSourcify.evidence_url, "https://sourcify.dev/server/v2/contract/1/0x0000000000000000000000000000000000000001");
const sourcifyNoMatch = normalizeSourcifyContractResponse({
  ...sourcifyContractFixture, match: null, runtimeMatch: null
}, { chainId: "1", address: sourcifyContractFixture.address });
assert.equal(sourcifyNoMatch.status, "not_verified");
assert.equal(sourcifyNoMatch.note.includes("not assessed"), true);
assert.throws(() => normalizeSourcifyContractResponse(sourcifyContractFixture, {
  chainId: "10", address: sourcifyContractFixture.address
}), /identity does not match/);
assert.throws(() => normalizeSourcifyContractResponse(sourcifyContractFixture, {
  chainId: "bad", address: sourcifyContractFixture.address
}), /numeric EVM chain ID/);
assert.throws(() => normalizeSourcifyContractResponse(sourcifyContractFixture, {
  chainId: "1", address: "0x1234"
}), /valid 20-byte/);

const sourcifyBackedAssessment = assessSolidityCompilerExposure({
  metadata: normalizedSourcify,
  bugs: compilerBugCatalogue
});
assert.equal(sourcifyBackedAssessment.status, "review_metadata_incomplete");
assert.equal(sourcifyBackedAssessment.candidates.some(x => x.bug_name === "OptimizerSensitiveBug"), true);
assert.equal(sourcifyBackedAssessment.candidates.find(x => x.bug_name === "IROnlyBug"), undefined);

const sourcifyVyper = normalizeSourcifyContractResponse({
  ...sourcifyContractFixture, compilation: { language: "Vyper", compiler: "vyper", compilerVersion: "0.4.1" }
}, { chainId: "1", address: sourcifyContractFixture.address });
assert.equal(sourcifyVyper.status, "verified_other_language");

const invalidCodePointFixture = `<rss><channel><item><title>Bad scalar &#x110000; handled safely</title><link>https://blog.ethereum.org/safe</link></item></channel></rss>`;
const safeScalarItems = parseEthereumFoundationFeed(invalidCodePointFixture);
assert.equal(safeScalarItems.length, 1);
assert.ok(safeScalarItems[0].normalized_payload.title.includes('�'), 'Invalid XML code points must be replaced, not crash parsing');

assert.throws(() => parseEthereumFoundationFeed('<rss><channel/></rss>'), /no item\/entry/);
assert.throws(() => parseEthereumFoundationFeed('<!DOCTYPE rss [<!ENTITY x "boom">]><rss/>'), /DTD and entity/);
assert.throws(() => parseEthereumFoundationFeed('x'.repeat(2 * 1024 * 1024 + 1)), /2 MiB/);
assert.throws(() => parseEthereumFoundationFeed('<html/>'), /not recognised/);

const oversizedItemCountFixture = `<rss><channel>${Array.from({length:205},(_,i)=>`<item><title>Item ${i}</title><guid>bounded:${i}</guid><link>https://blog.ethereum.org/bounded/${i}</link></item>`).join("")}</channel></rss>`;
assert.equal(parseEthereumFoundationFeed(oversizedItemCountFixture).length, 200, 'RSS parser must cap accepted entries at 200 per feed');

const namespacedAtomFixture = `<?xml version="1.0"?>
<atom:feed xmlns:atom="http://www.w3.org/2005/Atom">
  <atom:entry>
    <atom:title><![CDATA[Protocol & Client Update]]></atom:title>
    <atom:id>https://blog.ethereum.org/2026/12/protocol-update</atom:id>
    <atom:link rel="edit" href="https://blog.ethereum.org/internal/edit"/>
    <atom:link rel="alternate" href="https://blog.ethereum.org/2026/12/protocol-update"/>
    <atom:published>2026-12-02T10:00:00Z</atom:published>
    <atom:summary>Protocol research update</atom:summary>
  </atom:entry>
</atom:feed>`;
const categoryAtomRecords = parseEthereumFoundationFeed(
  namespacedAtomFixture,
  'https://blog.ethereum.org/en/protocol/feed.xml',
  'protocol'
);
assert.equal(categoryAtomRecords.length, 1, 'Namespaced Atom entries must be parsed');
assert.equal(categoryAtomRecords[0].normalized_payload.title, 'Protocol & Client Update');
assert.equal(categoryAtomRecords[0].source_url, 'https://blog.ethereum.org/2026/12/protocol-update');
assert.equal(categoryAtomRecords[0].normalized_payload.feed_category, 'protocol');
assert.equal(categoryAtomRecords[0].normalized_payload.source_feed, 'https://blog.ethereum.org/en/protocol/feed.xml');

const multibyteOversizeFixture = `<rss><channel><item><title>${'é'.repeat(1_100_000)}</title><link>https://blog.ethereum.org/large</link></item></channel></rss>`;
assert.throws(
  () => parseEthereumFoundationFeed(multibyteOversizeFixture),
  /2 MiB/,
  'RSS parser must enforce its response limit using UTF-8 bytes, not JavaScript character count'
);

for (const token of [
  'ingestion_records_run_provider_type_external_uidx', 'market_sentiment_snapshots', 'Public read market sentiment',
  'run_id, provider_id, record_type, external_record_id',
  'CoinPaprika', 'GeckoTerminal', 'DEX Screener', 'Alternative.me', 'Ethereum Chain Registry', 'Binance Public Market Data', 'Kraken Public Market Data', 'Ethereum Foundation Blog', 'blog.ethereum.org/en/feed.xml'
]) assert.ok(ingestionSql.includes(token), `Missing ingestion SQL safeguard/source: ${token}`);
for (const token of ['personal-use only', 'beta API', 'terms review', 'candidate_collection_only'])
  assert.ok(sourceCatalogue.includes(token), `Missing source policy: ${token}`);
assert.ok(alertWorker.includes('ageMs >= 0'), 'Future-dated market snapshots must not trigger price alerts');
assert.ok(alertWorker.includes('ageMs <= maxAgeHours * 60 * 60 * 1000'), 'Stale market snapshots must not trigger price alerts');
assert.ok(alertWorker.includes('.range(from, to)'), 'Alert evaluation must page through rule and unlock records');
assert.ok(alertWorker.includes('.in("id", tokenIds)'), 'Unlock token names should be fetched in batches, not one request per unlock');
assert.ok(alertWorker.includes('rule.event_type === "intelligence_update"'), 'Accepted intelligence updates must be evaluated');
assert.ok(alertWorker.includes('.eq("processing_status", "accepted")'), 'Intelligence alerts must require analyst acceptance');
assert.ok(alertWorker.includes("minimum_severity"), 'Intelligence alerts must support severity filters');
assert.ok(alertWorker.includes("source_url: record.source_url"), 'Intelligence notifications must retain source links');
assert.ok(workspace.includes('value="intelligence_update"'), 'Workspace must expose the supported intelligence alert type');

console.log('NEXORA dashboard, research, portfolio, workspace, alert evaluator and multi-source ingestion smoke checks passed.');

assert.ok(ingestion.includes('const isTestnet = Boolean(x.testnet)'), 'Chain registry must explicitly distinguish testnets');
assert.ok(ingestion.includes('isTestnet ? "evm_testnet_registry" : "evm_chain_registry"'), 'Testnets must have a dedicated candidate record type');
assert.ok(ingestion.includes('text(x.status) || "unknown"'), 'Unknown registry lifecycle must not be misreported as active');

assert.ok(ingestion.includes('airdrop_discovery_lead'), 'GitHub discovery must classify airdrop leads separately');
assert.ok(ingestion.includes('testnet_discovery_lead'), 'GitHub discovery must classify testnet leads separately');
assert.ok(ingestion.includes('grant_discovery_lead'), 'GitHub discovery must classify grant leads separately');
for (const token of [
  'ENABLE_OFFICIAL_FUNDING_DISCOVERY',
  'FUNDING_SOURCE_TERMS_REVIEWED',
  'official_funding_programme_candidate',
  'responseType: "text"',
  'human_review_required: true',
  'is_active: false',
  'requiresActiveProvider: true',
  'providerIsActive(job.slug)',
  'provider is inactive; activate it only after source-specific terms'
]) assert.ok(ingestion.includes(token), `Funding ingestion must remain gated and candidate-only: ${token}`);
assert.ok(
  ingestion.includes('Deno.env.get("ENABLE_OFFICIAL_FUNDING_DISCOVERY") === "true" && Deno.env.get("FUNDING_SOURCE_TERMS_REVIEWED") === "true"'),
  'Funding source fetches must require both explicit opt-in and source-terms review attestation'
);
assert.ok(ingestion.includes('accelerator_discovery_lead'), 'GitHub discovery must classify accelerator leads separately');
assert.ok(ingestion.includes('token_launch_discovery_lead'), 'GitHub discovery must classify token-launch leads separately');
assert.ok(githubDiscoveryModule.includes('discovery_query: query.trim()'), 'Discovery records must retain the originating search query');

assert.ok(alertWorker.includes('!Object.hasOwn(rank, requestedSeverity)'), 'Invalid minimum severity must be rejected');
assert.ok(alertWorker.includes('invalid minimum_severity; use low, moderate, high or critical.'), 'Invalid severity threshold must be reported');
assert.ok(alertWorker.includes('(rank[severity] ?? 0) < rank[requestedSeverity]'), 'Unknown source severity must not satisfy a minimum severity filter');

assert.ok(ingestionDesk.includes('verification_evidence_url'), 'Review desk must load and display primary-source verification evidence');
assert.ok(ingestionDesk.includes('Acceptance requires a public HTTPS evidence URL without credentials or local hosts.'), 'Acceptance must require a public HTTPS evidence URL');
assert.ok(ingestionDesk.includes('Add an analyst note explaining what was verified before accepting.'), 'Acceptance must require an analyst verification note');
assert.ok(ingestionDesk.includes('verification_evidence_url:evidence||null'), 'Review decisions must persist verification evidence');
assert.ok(ingestionSql.includes('ingestion_records_verification_evidence_https_check'), 'Proposed migration must constrain evidence URLs to HTTPS');

assert.ok(ingestionSql.includes('ingestion_records_accepted_requires_evidence_check'), 'Database must enforce evidence-backed acceptance for new candidate updates');
assert.ok(ingestionSql.includes(') not valid;'), 'Evidence acceptance constraint must preserve legacy rows for remediation while enforcing new writes');
assert.ok(ingestionSql.includes('accepted_without_primary_evidence_or_note'), 'Migration verification must report accepted records missing evidence or analyst notes');

const validEvidence = normalizePrimaryEvidenceUrl(' https://docs.example.org/security/advisory?q=1 ');
assert.equal(validEvidence, 'https://docs.example.org/security/advisory?q=1', 'Evidence helper must normalize public HTTPS URLs');
for (const invalid of [
  '', 'http://docs.example.org/advisory', 'javascript:alert(1)',
  'https://user:pass@docs.example.org/advisory', 'https://localhost/advisory',
  'https://service.internal/advisory', 'https://service.local/advisory',
  'https://127.0.0.1/advisory', 'https://192.168.1.10/advisory',
  'https://intranet/advisory', 'not a URL'
]) assert.equal(normalizePrimaryEvidenceUrl(invalid), null, `Evidence helper must reject unsafe URL: ${invalid}`);
assert.ok(ingestionDesk.includes("import {normalizePrimaryEvidenceUrl} from './evidence-url.mjs'"), 'Review desk must use the tested evidence URL validator');


assert.ok(contractDesk.includes("lookup-verified-contract"), 'Contract desk must invoke the authenticated on-demand lookup function');
assert.ok(contractDesk.includes("normalizeSourcifyContractResponse"), 'Contract desk must validate Sourcify contract identity');
assert.ok(contractDesk.includes("assessSolidityCompilerExposure"), 'Contract desk must run compiler-bug screening');
assert.ok(contractDesk.includes("signInWithOtp"), 'Contract lookup must require analyst sign-in');
assert.ok(contractDesk.includes("one EVM chain ID and contract address"), 'Contract desk must describe single-contract lookup scope');
assert.ok(contractLookupWorker.includes("supabase.auth.getUser(token)"), 'Lookup function must validate a signed-in user');
assert.ok(contractLookupWorker.includes("RATE_LIMIT = 8"), 'Lookup function must enforce a per-user request ceiling');
assert.ok(contractLookupWorker.includes('MAX_REQUEST_BYTES = 4 * 1024'), 'Contract lookup must cap incoming request bodies');
assert.ok(contractLookupWorker.includes('readBoundedRequestText(req, MAX_REQUEST_BYTES)'), 'Contract lookup must stream and bound request bodies before JSON parsing');
assert.ok(contractLookupWorker.includes('readBoundedResponseBytes(upstream, MAX_RESPONSE_BYTES)'), 'Contract lookup must stream and bound upstream responses before allocation');
assert.ok(contractLookupWorker.includes('MAX_RATE_LIMIT_KEYS = 10_000'), 'Contract lookup rate-limit state must have a hard memory bound');
assert.ok(contractLookupWorker.includes('redirect: "error"'), 'Contract lookup must not follow unexpected upstream redirects');
assert.ok(contractLookupWorker.includes("CACHE_TTL_MS = 6 * 60 * 60 * 1000"), 'Lookup function must cache repeated contract requests in the edge runtime');
assert.ok(contractLookupWorker.includes("User-Agent"), 'Sourcify requests must identify the NEXORA client');
assert.ok(contractLookupWorker.includes("Retry-After"), 'Upstream rate limits must be propagated to the client');
assert.ok(contractLookupWorker.includes('url.searchParams.set("fields", FIELDS)'), 'Lookup must request only the required Sourcify fields');
assert.ok(!contractLookupWorker.includes("/v2/contracts/"), 'Lookup function must not crawl the Sourcify bulk contract endpoint');
assert.ok(contractLookupWorker.includes("response identity did not match"), 'Lookup function must validate upstream contract identity');
assert.ok(home.includes('./contracts.html'), 'Main dashboard must link to contract intelligence');

const cloneImplementation = '1234567890abcdef1234567890abcdef12345678';
const cloneRuntime = '0x363d3d373d3d3d363d73' + cloneImplementation + '5af43d82803e903d91602b57fd5bf3';
const cloneAssessment = analyzeProxySignals({ runtimeBytecode: cloneRuntime });
assert.equal(cloneAssessment.is_proxy_candidate, true, 'Canonical EIP-1167 runtime must be detected');
assert.equal(cloneAssessment.implementation_address, '0x' + cloneImplementation, 'EIP-1167 implementation address must be extracted');
assert.ok(cloneAssessment.proxy_standards.includes('EIP-1167'));
const storageWord = '0x' + '0'.repeat(24) + cloneImplementation;
const eip1967Assessment = analyzeProxySignals({ implementationSlot: storageWord, adminSlot: storageWord });
assert.equal(eip1967Assessment.implementation_address, '0x' + cloneImplementation, 'EIP-1967 implementation slot must be decoded');
assert.equal(eip1967Assessment.admin_address, '0x' + cloneImplementation, 'EIP-1967 admin slot must be decoded');
assert.ok(eip1967Assessment.proxy_standards.includes('EIP-1967'));
assert.equal(EIP1967_SLOTS.implementation.length, 66, 'EIP-1967 implementation slot must be bytes32');
assert.equal(EIP1967_SLOTS.beacon.length, 66, 'EIP-1967 beacon slot must be bytes32');
assert.equal(EIP1967_SLOTS.admin.length, 66, 'EIP-1967 admin slot must be bytes32');
const beaconAssessment = analyzeProxySignals({ beaconSlot: storageWord });
assert.equal(beaconAssessment.beacon_address, '0x' + cloneImplementation, 'EIP-1967 beacon slot must be decoded');
assert.ok(beaconAssessment.limitations.some(x => x.includes('implementation()')), 'Beacon implementation limitation must be explicit');
assert.equal(analyzeProxySignals({ runtimeBytecode: '0x60006000' }).is_proxy_candidate, false, 'Unmatched bytecode must not be labelled a proxy');

assert.ok(contractDesk.includes("eth_getStorageAt"), 'Contract desk must read EIP-1967 storage through the user-selected RPC');
assert.ok(contractDesk.includes("eth_getCode"), 'Contract desk must inspect runtime and implementation bytecode');
assert.ok(contractDesk.includes("credentials:'omit'"), 'RPC requests must not send browser credentials');
assert.ok(contractDesk.includes("endpoint.protocol!=='https:'"), 'RPC inspection must require HTTPS endpoints');
assert.ok(cryptoToolsPage.includes('id="converter"') && cryptoToolsPage.includes('id="directory"'), 'Crypto tools page must expose converter and directory sections');
assert.ok(cryptoToolsPage.includes('id="filters"') && cryptoToolsPage.includes('id="search"'), 'Crypto tools page must provide search and category filters');
assert.ok(cryptoToolsModule.includes("token_market_snapshots"), 'Converter must use NEXORA market snapshots');
assert.ok(cryptoToolsModule.includes('futureSnapshots'), 'Converter must count and report future-dated market observations');
assert.ok(cryptoToolsModule.includes('invalidSnapshots'), 'Converter must ignore malformed or non-positive market observations');
assert.ok(cryptoToolsModule.includes('observed>now+5*60*1000'), 'Converter must reject snapshots more than five minutes in the future');
assert.ok(cryptoToolsModule.includes('INVALID FUTURE TIMESTAMP'), 'Converter must warn when a selected observation is future-dated');

assert.ok(cryptoToolsModule.includes("48*60*60*1000"), 'Converter must label observations older than 48 hours');
assert.ok(cryptoToolsModule.includes("noopener noreferrer"), 'External directory links must use safe target attributes');
assert.ok(proxyModule.includes("0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103"), 'Proxy analyzer must use the canonical EIP-1967 admin slot');
assert.ok(home.includes('./crypto-tools.html'), 'Main dashboard must link to the crypto tools directory');

const browserBugs = parseBrowserSolidityBugs([{uid:'SOL-2024-1',name:'ExampleBug',summary:'Test bug',severity:'high',introduced:'0.8.0',fixed:'0.8.20',conditions:{optimizer:true},link:'https://docs.soliditylang.org/en/latest/bugs.html'}]);
assert.equal(browserBugs.length,1,'Browser Solidity catalogue parser must accept a valid official-format record');
assert.equal(browserBugs[0].uid,'SOL-2024-1');
assert.equal(browserBugs[0].conditions.optimizer,true);
const browserIndex = parseBrowserSolidityIndex({'0.8.18':{released:'2023-01-01',bugs:['ExampleBug','ExampleBug']}});
assert.deepEqual(browserIndex['0.8.18'].bugs,['ExampleBug'],'Browser version index must deduplicate bug names');
assert.ok(!contractDesk.includes('../supabase/functions/'), 'Static contract page must not import modules from outside the web publish root');
assert.ok(solidityBrowserModule.includes('docs.soliditylang.org'), 'Browser catalogue parser must restrict explanatory links to official Solidity documentation');

assert.ok(cryptoToolsPage.includes('<strong>16</strong><span>Tool categories</span>'), 'Crypto tools page must accurately display its category count');
for (const category of ['Portfolio','Staking','Developer','Tax','NFT','Governance','Research']) assert.ok(cryptoToolsModule.includes("category:'"+category+"'"), 'Crypto tools directory must include '+category+' resources');
for (const resource of ['Zerion','Lido','Tenderly','Koinly','OpenSea','Snapshot','Messari']) assert.ok(cryptoToolsModule.includes("name:'"+resource+"'"), 'Missing curated crypto tool: '+resource);
assert.ok(sharedUiCss.includes('prefers-reduced-motion'), 'Shared UI system must respect reduced-motion preferences');
assert.ok(sharedUiCss.includes(':focus-visible'), 'Shared UI system must provide visible keyboard focus');
for (const page of [home,contractDesk,cryptoToolsPage,research,portfolio,workspace,ingestionDesk]) {
 assert.ok(page.includes('nexora-ui.css'), 'All core NEXORA pages must load the shared design system');
}

const cryptoToolsScript = cryptoToolsModule.replace(/^import .*;\s*/m,'');
assert.doesNotThrow(()=>new Function(cryptoToolsScript),'Crypto tools module must parse as valid browser JavaScript');

assert.ok(cryptoToolsModule.includes('selectedForCompare'), 'Crypto tools must support comparison selection');
assert.ok(cryptoToolsModule.includes('Compare selected tools'), 'Crypto tools must render side-by-side comparison details');
assert.ok(cryptoToolsPage.includes('id="compare-panel"'), 'Crypto tools page must include the comparison panel');
assert.ok(cryptoToolsPage.includes('.compare-grid'), 'Comparison layout must have responsive styling');

assert.ok(cryptoToolsModule.includes("verificationStatus='Not independently verified'"), 'Directory entries must clearly disclose verification status');
assert.ok(cryptoToolsModule.includes("sourceType='Provider homepage'"), 'Directory entries must expose source type');
assert.ok(cryptoToolsModule.includes('catalogueReviewedAt'), 'Directory entries must expose catalogue review date');
assert.ok(cryptoToolsModule.includes('regionalAvailability'), 'Directory entries must disclose regional availability assessment');
assert.ok(cryptoToolsPage.includes('Published records show their country-scoped review status'), 'Directory page must distinguish published evidence-reviewed records from curated fallback entries');
assert.ok(cryptoToolsPage.includes('id="directory-status"'), 'Directory page must expose live provider loading and fallback status');
assert.ok(cryptoToolsModule.includes('Listing verification'), 'Comparison view must include verification status');
assert.ok(cryptoToolsModule.includes("from('provider_directory').select('slug,name,category,official_url,summary,custody_model,verification_status,verification_scope_country,regional_availability,last_reviewed_at,published').eq('published',true)"), 'Public directory must only load published provider records');
assert.ok(cryptoToolsModule.includes('curatedToolsData'), 'Curated directory must remain available as a fallback');
assert.ok(cryptoToolsModule.includes('loadProviderDirectory();'), 'Public directory must attempt to load approved database records');
assert.ok(cryptoToolsModule.includes('databasePublished:true'), 'Published provider records must be distinguishable from curated fallback entries');
assert.ok(cryptoToolsModule.includes('verificationScopeCountry'), 'Published provider records must display country verification scope');


const accessSql = readFileSync(new URL('../supabase/proposed/research-access.sql', import.meta.url), 'utf8');
assert.ok(accessSql.includes("lower(coalesce(confidence_level,'')) in ('verified','corroborated','confirmed')"), 'Public projects must be limited to reviewed confidence levels');
assert.ok(accessSql.includes('where p.id = funding_rounds.project_id'), 'Public funding rounds must inherit the verified-project visibility gate');
assert.ok(accessSql.includes('where pf.founder_id = founders.id'), 'Founder directory visibility must be limited to founders linked to verified projects');
assert.ok(accessSql.includes('where fr.id = funding_investors.funding_round_id'), 'Funding investor links must inherit the verified-project visibility gate');

assert.ok(sqlFixture.includes('create schema if not exists auth'), 'SQL rehearsal must provide an isolated Supabase auth schema');
assert.ok(sqlFixture.includes('create event trigger ensure_rls'), 'SQL rehearsal must verify that security hardening preserves the RLS event trigger');
assert.ok(sqlAssertions.includes('Anonymous write-related table grants remain in public schema'), 'SQL rehearsal must verify least-privilege anonymous grants');
assert.ok(sqlAssertions.includes('Service-role ingestion write grant was not preserved'), 'SQL rehearsal must verify service-role ingestion privileges remain intact');
assert.ok(sqlFixture.includes('create role service_role nologin bypassrls'), 'SQL rehearsal must model the service role');
assert.ok(sqlAssertions.includes('Cross-user watchlist visibility detected'), 'SQL rehearsal must test per-user workspace isolation');
assert.ok(sqlAssertions.includes('Anonymous project visibility should contain only one verified project'), 'SQL rehearsal must test publication RLS');
assert.ok(sqlAssertions.includes('Evidence timestamps were not stamped by database trigger'), 'SQL rehearsal must test provider evidence timestamp enforcement');
assert.ok(workflow.includes('sql-migration-rehearsal:'), 'CI must execute proposed SQL migrations against disposable PostgreSQL');
assert.ok(workflow.includes('Verify migration idempotency'), 'CI must verify the complete migration chain can be safely rerun');
for (const migration of ['security-hardening.sql','research-access.sql','user-workspace.sql','intelligence-ingestion.sql','alert-notifications.sql','provider-intelligence.sql','performance-indexes.sql']) {
 assert.ok(workflow.includes(migration), 'SQL rehearsal must include '+migration);
}
const performanceSql = readFileSync(new URL('../supabase/proposed/performance-indexes.sql', import.meta.url), 'utf8');
for (const indexName of [
  'funding_investors_investor_id_idx','narratives_parent_narrative_id_idx',
  'project_ecosystems_ecosystem_id_idx','project_founders_founder_id_idx',
  'project_metrics_snapshots_provider_id_idx','project_metrics_snapshots_token_id_idx',
  'project_updates_source_id_idx','token_unlocks_source_id_idx'
]) assert.ok(performanceSql.includes(indexName), 'Performance migration must create '+indexName);
assert.ok(sqlAssertions.includes('Expected eight foreign-key support indexes'), 'SQL rehearsal must assert the full foreign-key index set');
const providerSql = readFileSync(new URL('../supabase/proposed/provider-intelligence.sql', import.meta.url), 'utf8');
assert.ok(providerSql.includes('constraint provider_published_must_be_verified check (not published or verification_status = \'verified\')'), 'Database must prevent publishing unverified provider records');
assert.ok(providerSql.includes('grant insert, update on public.provider_directory to authenticated;'), 'Provider directory records must not be deletable through authenticated grants');
const providerSeedRows = providerSql.match(/^  \('[a-z0-9-]+', '/gm) || [];
assert.equal(providerSeedRows.length,44,'Provider intelligence migration must seed all 44 curated tools as review drafts');
assert.ok(providerSql.includes('(slug, name, category, official_url, summary, custody_model)\nvalues'), 'Provider seed insert must use the six explicitly supplied columns and rely on safe unverified defaults');
assert.ok(providerSql.includes('-- Seed the existing curated catalogue as private, unverified review drafts.'),'Seeded providers must be explicitly described as unverified private drafts');
assert.ok(providerSql.includes('on conflict (slug) do nothing;'),'Provider catalogue seeding must be safe to rerun without overwriting reviewed records');
assert.ok(providerSql.includes('create table if not exists public.provider_directory'), 'Provider intelligence proposal must define provider records');
assert.ok(providerSql.includes('create table if not exists public.provider_evidence'), 'Provider intelligence proposal must store source evidence');
assert.ok(providerSql.includes('create table if not exists public.provider_review_events'), 'Provider intelligence proposal must preserve review history');
assert.ok(providerSql.includes("'official_homepage','fees','supported_networks'"), 'Verified status must require primary evidence categories');
assert.ok(providerSql.includes("checked_at >= now() - interval '90 days'"), 'Verification evidence must be fresh');
assert.ok(providerSql.includes("checked_at <= now() + interval '5 minutes'"), 'Future-dated evidence must not pass verification');
assert.ok(providerSql.includes('verification_scope_country'), 'Verified status must be country-scoped');
assert.ok(providerSql.includes("new.last_reviewed_at < now() - interval '90 days'"), 'Verified provider review timestamp must be fresh');
assert.ok(providerSql.includes("new.reviewed_by is distinct from auth.uid()"), 'Verified reviewer identity must match the authenticated user');
assert.ok(providerSql.includes('new.checked_at = now();'), 'Evidence check timestamps must be assigned by the database');
assert.ok(providerSql.includes('provider_evidence_server_timestamp'), 'Provider evidence insertion must use a server timestamp trigger');

assert.ok(providerSql.includes('enable row level security'), 'Provider intelligence tables must enable RLS');
assert.ok(providerSql.includes('published = true'), 'Public provider access must be limited to published records');
assert.ok(providerSql.includes("last_reviewed_at >= now() - interval '90 days'"), 'Public provider directory must hide expired country reviews');
assert.ok(providerSql.includes("array['admin','analyst','reviewer']"), 'Evidence access must be role-gated');
assert.ok(providerSql.includes('grant select, insert on public.provider_review_events'), 'Review history must be append-only for authenticated users');

assert.ok(providerReview.includes('Provider intelligence'), 'Provider review workspace must be discoverable by its title');
assert.ok(providerReview.includes("db.rpc('nexora_my_roles')"), 'Provider review workspace must enforce staff roles');
assert.ok(providerReview.includes("db.from('provider_directory')"), 'Provider review workspace must use provider directory records');
assert.ok(providerReview.includes("db.from('provider_evidence')"), 'Provider review workspace must record source evidence');
assert.ok(providerReview.includes("db.from('provider_review_events')"), 'Provider review workspace must write review history');
assert.ok(providerReview.includes("p.verification_status!=='verified'"), 'Unverified provider records must not be publishable');
assert.ok(providerReview.includes("status==='verified'&&!country"), 'Verified decisions must require a country scope');
assert.ok(providerReview.includes('reviewer access'), 'Reviewer role must be read-only');

assert.ok(ingestionWorker.includes('const MAX_CONCURRENT_PROVIDERS = 2;'), 'Ingestion must cap concurrent provider fan-out');
assert.ok(ingestionWorker.includes('mapWithConcurrency(jobs, MAX_CONCURRENT_PROVIDERS'), 'Provider jobs must use the global concurrency cap');
assert.ok(providerReview.includes('Provider operations monitor'), 'Staff provider dashboard must include operations monitoring');
assert.ok(providerReview.includes("db.from('data_providers')"), 'Provider health must use the registered provider catalogue');
assert.ok(providerReview.includes("db.from('ingestion_runs')"), 'Provider health must use persisted ingestion history');
assert.ok(providerReview.includes("db.rpc('nexora_my_roles')"), 'Provider health must remain behind staff-role authentication');
assert.ok(providerReview.includes('function providerHealthSummary'), 'Provider dashboard must derive health states from run history');
assert.ok(providerReview.includes("provider.slug==='frankfurter-fx'?36:24"), 'Provider dashboard must use the documented FX freshness exception');
assert.ok(providerReview.includes("status='never_succeeded'"), 'Provider dashboard must identify providers without a successful run');

assert.ok(providerReview.includes('completed>now'), 'Provider dashboard must reject materially future-dated successful runs');
assert.ok(providerReview.includes('Timestamp anomaly: latest run has a missing, future-dated or inconsistent timestamp.'), 'Provider dashboard must disclose anomalous run timestamps');
assert.ok(providerHealthModule.includes('timestamp_anomaly'), 'Provider health summaries must expose timestamp anomalies');
assert.ok(providerHealthModule.includes('latestTimestampAnomaly'), 'Provider health worker must not count future or inconsistent runs as healthy');

assert.ok(providerReview.includes("status='stale'"), 'Provider dashboard must identify stale successful data');
assert.ok(providerReview.includes("status='degraded'"), 'Provider dashboard must identify recent failed or partial runs');
assert.ok(providerReview.includes('Latest error:'), 'Provider dashboard must expose bounded latest operational error context');

assert.ok(providerReview.includes('Cross-exchange market comparison'), 'Staff workspace must include cross-exchange comparison view');
assert.ok(providerReview.includes("db.from('ingestion_records')"), 'Cross-exchange comparison must use stored ingestion observations');
assert.ok(providerReview.includes("db.from('tokens')"), 'Cross-exchange comparison must use the canonical token registry');
assert.ok(providerReview.includes("['binance_spot_ticker','kraken_spot_ticker','bybit_spot_ticker','okx_spot_ticker']"), 'Comparison view must be limited to the approved spot ticker record types');
assert.ok(marketComparisonModule.includes('uniqueAssets'), 'Asset identity matching must exclude ambiguous duplicate symbols');
assert.ok(releaseGate.includes('NO-GO for production promotion'), 'Release checklist must state the current production decision');
assert.ok(releaseGate.includes('synthetic'), 'Release checklist must distinguish the disposable CI fixture from a real production restore');
assert.ok(releaseGate.includes('separate explicit approval'), 'Release checklist must require separate approval for production actions');
assert.ok(marketComparisonModule.includes('maxAgeMs'), 'Comparison must enforce observation freshness');
assert.ok(marketComparisonModule.includes('futureToleranceMs'), 'Comparison must reject materially future-dated observations');
assert.ok(marketComparisonModule.includes('maxComparisonSkewMs'), 'Comparison must enforce a maximum inter-venue observation-time skew');
assert.ok(providerReview.includes('two minutes apart'), 'Staff comparison UI must disclose its observation-time alignment rule');
assert.ok(providerReview.includes('observation_skew_seconds'), 'Staff comparison UI must display actual observation-time skew');
assert.ok(marketComparisonModule.includes('same quote'), 'Comparison documentation must state quote-asset matching constraint');



for (const [page,label] of [[research,'research'],[portfolio,'portfolio'],[ingestionDesk,'ingestion'],[providerReview,'provider review'],[contractDesk,'contract desk'],[workspace,'watchlists']]) {
 assert.ok(page.includes("protocol==='https:'"), label+' external evidence links must require HTTPS');
 assert.ok(page.includes('!u.username&&!u.password')||page.includes('!url.username&&!url.password'), label+' external links must reject embedded URL credentials');
}
assert.ok(contractDesk.includes('safeHttpsUrl(m.evidence_url)'), 'Sourcify evidence links must be HTTPS validated');
assert.ok(contractDesk.includes('safeHttpsUrl(c.source_link)'), 'Solidity bug catalogue links must be HTTPS validated');
assert.ok(workspace.includes('safeHttpsUrl(x.source_url)'), 'Notification source links must be HTTPS validated');
assert.ok(providerReview.includes('safeHttpsUrl(x.source_url)'), 'Provider evidence links must be HTTPS validated');
assert.ok(providerReview.includes('safeHttpsUrl(p.official_url)'), 'Provider homepage links must be HTTPS validated');

assert.ok(!/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(providerReview), 'Privileged server key must never appear in provider review browser code');
const providerReviewScript = providerReview.slice(providerReview.indexOf('<script type="module">') + '<script type="module">'.length, providerReview.indexOf('</script>', providerReview.indexOf('<script type="module">'))).replace("import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.57.0';", '').replace("import {buildCrossExchangeComparisons} from './market-comparison.mjs';", '');;
assert.doesNotThrow(() => new Function(providerReviewScript), 'Provider review browser module must parse');
const cryptoToolsModuleScript = cryptoToolsModule.replace(/^import\s+.*?;\s*/m, '');
assert.doesNotThrow(() => new Function(cryptoToolsModuleScript), 'Crypto tools browser module must parse');
assert.ok(cryptoToolsModule.includes('function safeHttpsUrl(value)'), 'Published provider URLs must pass strict HTTPS validation');
assert.ok(cryptoToolsModule.includes('url.protocol===\'https:\'&&!url.username&&!url.password'), 'Provider URLs must reject non-HTTPS schemes and embedded credentials');
assert.ok(cryptoToolsModule.includes('!Number.isFinite(reviewedAt)||reviewedAt>Date.now()+5*60*1000'), 'Published provider rows must reject invalid and future review timestamps');




const frankfurterRows = parseFrankfurterRates([
  { date: '2026-12-02', base: 'USD', quote: 'INR', rate: 89.25 },
  { date: '2026-12-02', base: 'USD', quote: 'EUR', rate: 0.92 },
  { date: '2026-12-02', base: 'USD', quote: 'INR', rate: 89.25 },
  { date: '2026-12-02', base: 'USD', quote: 'BAD', rate: 0 },
  { date: '2026-02-30', base: 'USD', quote: 'GBP', rate: 0.8 },
  { date: '2026-12-02', base: 'USD', quote: 'USD', rate: 1 },
]);
assert.equal(frankfurterRows.length, 2, 'Frankfurter adapter must retain valid unique FX reference rates only');
assert.equal(frankfurterRows[0].external_record_id, '2026-12-02:USD:INR');
assert.equal(frankfurterRows[0].normalized_payload.rate, 89.25);
assert.equal(frankfurterRows[0].normalized_payload.executable_quote, false, 'FX reference rates must not be presented as executable quotes');
assert.equal(frankfurterRows[0].normalized_payload.rate_type, 'daily_reference_rate');
assert.throws(() => parseFrankfurterRates({ rates: [] }), /not an array/, 'Frankfurter adapter must reject unexpected response shapes');


const bybitTickers = parseBybitSpotTickers({
  retCode: 0, time: 1796256000000,
  result: { list: [
    { symbol: 'BTCUSDT', lastPrice: '90000', bid1Price: '89999', ask1Price: '90001', price24hPcnt: '0.02', volume24h: '100', turnover24h: '9000000' },
    { symbol: 'BTCUSDT', lastPrice: '90000' },
    { symbol: '', lastPrice: '1' },
  ] },
});
assert.equal(bybitTickers.length, 1, 'Bybit adapter must deduplicate and reject empty symbols');
assert.equal(bybitTickers[0].normalized_payload.last_price, 90000);
assert.equal(bybitTickers[0].normalized_payload.price_change_24h_fraction, 0.02);
assert.throws(() => parseBybitSpotTickers({ retCode: 10001, result: { list: [] } }), /non-zero retCode/);

const okxTickers = parseOkxSpotTickers({
  code: '0',
  data: [
    { instId: 'BTC-USDT', last: '90000', bidPx: '89999', askPx: '90001', open24h: '88000', high24h: '91000', low24h: '87000', vol24h: '10', volCcy24h: '900000' , ts: '1796256000000' },
    { instId: 'BTC-USDT', last: '90000' },
  ],
});
assert.equal(okxTickers.length, 1, 'OKX adapter must deduplicate instruments');
assert.equal(okxTickers[0].normalized_payload.symbol, 'BTC-USDT');
assert.equal(okxTickers[0].normalized_payload.base_volume_24h, 10);
assert.throws(() => parseOkxSpotTickers({ code: '500', data: [] }), /non-zero code/);



const comparisonNow = Date.parse('2026-12-03T12:00:00.000Z');
const comparisonTokens = [
  { id:'t1', coingecko_id:'bitcoin', symbol:'btc', name:'Bitcoin' },
  { id:'t2', coingecko_id:'wrapped-bitcoin', symbol:'btc', name:'Wrapped Bitcoin' },
  { id:'t3', coingecko_id:'ethereum', symbol:'eth', name:'Ethereum' },
  { id:'t4', coingecko_id:'dogecoin', symbol:'doge', name:'Dogecoin' },
];
const comparisonRows = [
  { record_type:'binance_spot_ticker', external_record_id:'BTCUSDT', collected_at:'2026-12-03T11:59:00.000Z', normalized_payload:{symbol:'BTCUSDT',last_price:'90000'}, source_url:'https://example.com/binance' },
  { record_type:'bybit_spot_ticker', external_record_id:'BTCUSDT', collected_at:'2026-12-03T11:58:30.000Z', normalized_payload:{symbol:'BTCUSDT',last_price:'90100'}, source_url:'https://example.com/bybit' },
  { record_type:'okx_spot_ticker', external_record_id:'BTC-USDT', collected_at:'2026-12-03T11:58:00.000Z', normalized_payload:{symbol:'BTC-USDT',last_price:'89900'} },
  { record_type:'kraken_spot_ticker', external_record_id:'XXBTZUSD', collected_at:'2026-12-03T11:59:00.000Z', normalized_payload:{pair:'XXBTZUSD',last_price:'90200'} },
  { record_type:'binance_spot_ticker', external_record_id:'ETHUSDT', collected_at:'2026-12-03T11:59:00.000Z', normalized_payload:{symbol:'ETHUSDT',last_price:'3000'} },
  { record_type:'bybit_spot_ticker', external_record_id:'ETH-USDT', collected_at:'2026-12-03T11:59:00.000Z', normalized_payload:{symbol:'ETH-USDT',last_price:'3010'} },
  { record_type:'binance_spot_ticker', external_record_id:'DOGEUSDT', collected_at:'2026-12-03T11:00:00.000Z', normalized_payload:{symbol:'DOGEUSDT',last_price:'0.2'} },
  { record_type:'binance_spot_ticker', external_record_id:'SOLUSDT', collected_at:'2026-12-03T11:59:00.000Z', normalized_payload:{symbol:'SOLUSDT',last_price:'100'} },
  { record_type:'bybit_spot_ticker', external_record_id:'SOLUSDC', collected_at:'2026-12-03T11:59:00.000Z', normalized_payload:{symbol:'SOLUSDC',last_price:'100.1'} },
];
const comparisons = buildCrossExchangeComparisons(comparisonTokens,comparisonRows,{now:comparisonNow});
assert.equal(comparisons.length,1,'Ambiguous duplicate token symbols, stale tickers, and different quote assets must not be combined');
assert.equal(comparisons[0].asset_id,'ethereum');
assert.equal(comparisons[0].venue_count,2);

const krakenOnly = buildCrossExchangeComparisons(
  [{coingecko_id:'bitcoin',symbol:'BTC',name:'Bitcoin'}],
  [
    {record_type:'kraken_spot_ticker',external_record_id:'XXBTZUSD',collected_at:'2026-12-03T11:59:00.000Z',normalized_payload:{pair:'XXBTZUSD',last_price:'90000'}},
    {record_type:'bybit_spot_ticker',external_record_id:'BTCUSDT',collected_at:'2026-12-03T11:59:00.000Z',normalized_payload:{symbol:'BTCUSDT',last_price:'90100'}},
  ],
  {now:comparisonNow},
);
assert.equal(krakenOnly.length,0,'Kraken USD and Bybit USDT must not be combined as if their quote assets were identical');
const krakenUsdOnly = buildCrossExchangeComparisons(
  [{coingecko_id:'bitcoin',symbol:'BTC',name:'Bitcoin'}],
  [
    {record_type:'kraken_spot_ticker',external_record_id:'XXBTZUSD',collected_at:'2026-12-03T11:59:00.000Z',normalized_payload:{pair:'XXBTZUSD',last_price:'90000'}},
    {record_type:'binance_spot_ticker',external_record_id:'BTCUSD',collected_at:'2026-12-03T11:59:00.000Z',normalized_payload:{symbol:'BTCUSD',last_price:'90100'}},
  ],
  {now:comparisonNow},
);
assert.equal(krakenUsdOnly.length,1,'Kraken legacy XBT/ZUSD notation must normalize to BTC/USD');
assert.equal(krakenUsdOnly[0].quote,'USD');

const skewedComparison = buildCrossExchangeComparisons(
  [{coingecko_id:'bitcoin',symbol:'BTC',name:'Bitcoin'}],
  [
    {record_type:'binance_spot_ticker',external_record_id:'BTCUSDT',collected_at:'2026-12-03T11:59:00.000Z',normalized_payload:{symbol:'BTCUSDT',last_price:'90000'}},
    {record_type:'bybit_spot_ticker',external_record_id:'BTCUSDT',collected_at:'2026-12-03T11:55:00.000Z',normalized_payload:{symbol:'BTCUSDT',last_price:'91000'}},
    {record_type:'okx_spot_ticker',external_record_id:'BTC-USDT',collected_at:'2026-12-03T11:58:30.000Z',normalized_payload:{symbol:'BTC-USDT',last_price:'90100'}},
  ],
  {now:comparisonNow},
);
assert.equal(skewedComparison.length,1,'Only observations within the comparison-time window should be compared');
assert.equal(skewedComparison[0].venue_count,2,'Older venue observation must be excluded from a temporally skewed comparison');
assert.equal(skewedComparison[0].observation_skew_seconds,30);
assert.equal(buildCrossExchangeComparisons(
  [{coingecko_id:'bitcoin',symbol:'BTC',name:'Bitcoin'}],
  [
    {record_type:'binance_spot_ticker',external_record_id:'BTCUSDT',collected_at:'2026-12-03T11:59:00.000Z',normalized_payload:{symbol:'BTCUSDT',last_price:'90000'}},
    {record_type:'bybit_spot_ticker',external_record_id:'BTCUSDT',collected_at:'2026-12-03T11:55:00.000Z',normalized_payload:{symbol:'BTCUSDT',last_price:'91000'}},
  ],
  {now:comparisonNow,maxComparisonSkewMs:5*60*1000},
).length,1,'The comparison skew threshold should be configurable for controlled analysis');

assert.ok(comparisons[0].spread_percent>0);
assert.throws(()=>buildCrossExchangeComparisons({},[]),/requires token and observation arrays/);
assert.equal(buildCrossExchangeComparisons(comparisonTokens,comparisonRows,{now:comparisonNow,maxAgeMs:1000}).length,0,'Stale observations must be excluded');

const healthNow = Date.parse('2026-12-03T12:00:00.000Z');
const health = summarizeProviderHealth(
  [
    { id: 'p1', slug: 'healthy-source' },
    { id: 'p2', slug: 'degraded-source' },
    { id: 'p3', slug: 'stale-source' },
    { id: 'p4', slug: 'new-source' },
  ],
  [
    { provider_id: 'p1', status: 'completed', started_at: '2026-12-03T11:00:00.000Z', completed_at: '2026-12-03T11:01:00.000Z', records_discovered: 10, records_processed: 10, records_failed: 0 },
    { provider_id: 'p2', status: 'partial', started_at: '2026-12-03T11:30:00.000Z', completed_at: '2026-12-03T11:31:00.000Z', records_discovered: 5, records_processed: 4, records_failed: 1, error_details: 'One endpoint timed out' },
    { provider_id: 'p2', status: 'completed', started_at: '2026-12-03T10:00:00.000Z', completed_at: '2026-12-03T10:01:00.000Z', records_discovered: 8, records_processed: 8, records_failed: 0 },
    { provider_id: 'p3', status: 'completed', started_at: '2026-12-01T00:00:00.000Z', completed_at: '2026-12-01T00:01:00.000Z', records_discovered: 8, records_processed: 8, records_failed: 0 },
    { provider_id: 'p3', status: 'failed', started_at: '2026-12-02T00:00:00.000Z', completed_at: '2026-12-02T00:01:00.000Z', records_discovered: 0, records_processed: 0, records_failed: 1 },
  ],
  healthNow,
);
assert.deepEqual(health.map((item) => item.health_status), ['healthy', 'degraded', 'stale', 'never_succeeded']);
assert.equal(health[1].consecutive_failed_runs, 1, 'Health should count failed runs after the latest successful run');
assert.equal(health[1].latest_error, 'One endpoint timed out');
assert.equal(health[2].last_success_at, '2026-12-01T00:01:00.000Z');
assert.equal(health[3].last_success_age_hours, null);
assert.equal(health[0].interpretation.includes('not a data-accuracy'), true);

const anomalyHealth = summarizeProviderHealth(
  [
    { id: 'p5', slug: 'future-success' },
    { id: 'p6', slug: 'inconsistent-success' },
    { id: 'p7', slug: 'missing-completion' },
    { id: 'p8', slug: 'future-failure-after-success' },
  ],
  [
    { provider_id: 'p5', status: 'completed', started_at: '2026-12-03T12:01:00.000Z', completed_at: '2026-12-03T12:02:00.000Z' },
    { provider_id: 'p6', status: 'completed', started_at: '2026-12-03T11:59:00.000Z', completed_at: '2026-12-03T11:58:00.000Z' },
    { provider_id: 'p7', status: 'completed', started_at: '2026-12-03T11:59:00.000Z', completed_at: null },
    { provider_id: 'p8', status: 'completed', started_at: '2026-12-03T11:00:00.000Z', completed_at: '2026-12-03T11:01:00.000Z' },
    { provider_id: 'p8', status: 'failed', started_at: '2026-12-03T12:01:00.000Z', completed_at: '2026-12-03T12:02:00.000Z' },
  ],
  healthNow,
);
assert.deepEqual(anomalyHealth.map((item) => item.health_status), ['never_succeeded', 'never_succeeded', 'never_succeeded', 'degraded'],
  'Future-dated, inverted and incomplete completion timestamps must never count as fresh successes');
assert.equal(anomalyHealth[0].timestamp_anomaly, true);
assert.equal(anomalyHealth[3].timestamp_anomaly, true);
assert.equal(anomalyHealth[3].last_success_at, '2026-12-03T11:01:00.000Z',
  'A future-dated latest failure must not erase the last valid success, but must degrade current health');

assert.throws(() => summarizeProviderHealth({}, []), /requires provider and run arrays/);


assert.ok(productionAudit.includes('Safe for the Supabase SQL Editor: SELECT statements only'), 'Production audit must be explicitly read-only');
assert.ok(productionAudit.includes('has_table_privilege'), 'Production audit must inspect effective table grants');
assert.ok(productionAudit.includes('pg_policies'), 'Production audit must inspect row-level security policies');
assert.ok(productionAudit.includes('pg_event_trigger'), 'Production audit must inspect event triggers');
assert.ok(productionAudit.includes('pg_default_acl'), 'Production audit must inspect default privileges');
assert.ok(!/^\s*(insert|update|delete|alter|drop|create|grant|revoke|truncate|do)\\b/im.test(productionAudit.replace(/^\s*--.*$/gm, '')), 'Production audit must contain no mutating SQL statements');
assert.ok(!productionAudit.includes('cron.command') || productionAudit.includes('Never select cron.command'), 'Production audit must warn against exposing scheduled command credentials');


const githubDiscoveryFixture = {
  items: [
    { full_name: 'Acme/chain', html_url: 'https://github.com/Acme/chain', description: 'A chain', language: 'Rust', stargazers_count: 120, forks_count: 10, open_issues_count: 4, pushed_at: '2026-12-02T10:00:00Z', created_at: '2025-01-01T00:00:00Z', topics: ['blockchain', 'testnet'], archived: false, fork: false },
    { full_name: 'Acme/fork', html_url: 'https://github.com/Acme/fork', fork: true },
    { full_name: 'Acme/archived', html_url: 'https://github.com/Acme/archived', archived: true },
    { full_name: 'Acme/spoof', html_url: 'https://evil.example/Acme/spoof' },
    { full_name: 'Acme/mismatch', html_url: 'https://github.com/Other/repo' },
    { full_name: 'Acme/future', html_url: 'https://github.com/Acme/future', pushed_at: '2099-01-01T00:00:00Z' },
    { full_name: 'Acme/bad-date', html_url: 'https://github.com/Acme/bad-date', pushed_at: 'not-a-date' },
    { full_name: 'Acme/bad-created', html_url: 'https://github.com/Acme/bad-created', created_at: 'yesterday-ish' },
    { full_name: '../bad', html_url: 'https://github.com/../bad' },
  ],
};
const githubLeads = parseGitHubRepositorySearch(githubDiscoveryFixture, 'testnet blockchain', 'testnet_discovery_lead');
assert.equal(githubLeads.length, 1, 'GitHub discovery must reject forks, archived, off-domain, mismatched and invalid/future-dated records');
assert.equal(githubLeads[0].external_record_id, 'acme/chain');
assert.equal(githubLeads[0].source_url, 'https://github.com/Acme/chain');
assert.equal(githubLeads[0].normalized_payload.lead_category, 'testnet_discovery_lead');
assert.deepEqual(githubLeads[0].normalized_payload.topics, ['blockchain', 'testnet']);
assert.equal(githubLeads[0].normalized_payload.stars, 120);
assert.equal(parseGitHubRepositorySearch({ items: [{ full_name: 'Acme/partial', html_url: 'https://github.com/Acme/partial', stargazers_count: 'unknown' }] }, 'partial', 'testnet_discovery_lead')[0].normalized_payload.stars, null, 'Missing/invalid counts must remain unknown rather than becoming zero');
assert.throws(() => parseGitHubRepositorySearch({ items: {} }, 'testnet', 'testnet_discovery_lead'), /not recognised/);
assert.throws(() => parseGitHubRepositorySearch({ items: [] }, '', 'testnet_discovery_lead'), /query is required/);
assert.throws(() => parseGitHubRepositorySearch({ items: [] }, 'testnet', 'bad type!'), /record type/);

const fundingHtml = '<html><head><title>Example Ecosystem Support</title><meta name="description" content="Support for open-source builders &amp; researchers"><link rel="canonical" href="https://esp.ethereum.foundation/"></head><body><a href="/apply">Apply</a></body></html>';
const fundingCandidates = parseOfficialFundingProgrammePage(fundingHtml, 'ethereum-foundation-esp');
assert.equal(fundingCandidates.length, 1);
assert.equal(fundingCandidates[0].external_record_id, 'ethereum-foundation-esp');
assert.equal(fundingCandidates[0].source_url, 'https://esp.ethereum.foundation/');
assert.equal(fundingCandidates[0].normalized_payload.programme_owner, 'Ethereum Foundation');
assert.equal(fundingCandidates[0].normalized_payload.status, 'unverified');
assert.equal(fundingCandidates[0].normalized_payload.publication_status, 'unpublished');
assert.equal(fundingCandidates[0].normalized_payload.official_application_url, null, 'A generic page link must not be promoted to an application URL');
assert.equal(fundingCandidates[0].normalized_payload.deadline_at, null, 'A deadline must never be inferred from landing-page metadata');
assert.match(fundingCandidates[0].normalized_payload.evidence_excerpt, /open-source builders & researchers/);
assert.equal(officialFundingSourceSlugs().length, 6);
assert.throws(() => parseOfficialFundingProgrammePage(fundingHtml, 'unlisted-source'), /allowlist/);
assert.throws(() => parseOfficialFundingProgrammePage('<html><title> </title></html>', 'ethereum-foundation-esp'), /usable title/);
assert.throws(() => parseOfficialFundingProgrammePage('<title>Wrong</title><link rel="canonical" href="https://evil.example/"></link>', 'ethereum-foundation-esp'), /Canonical URL/);
assert.throws(() => parseOfficialFundingProgrammePage('x'.repeat(2_000_001), 'ethereum-foundation-esp'), /exceeds/);


const exportFixtureDir = await mkdtemp(join(tmpdir(), 'nexora-export-check-'));
try {
  await Promise.all([
    writeFile(join(exportFixtureDir, 'roles.sql'), 'CREATE ROLE export_test;\\n'),
    writeFile(join(exportFixtureDir, 'schema.sql'), 'CREATE TABLE public.export_test (id integer);\\n'),
    writeFile(join(exportFixtureDir, 'data.sql'), 'COPY public.export_test (id) FROM stdin;\\n1\\n\\.\\n'),
  ]);
  const exportManifest = await verifyManualExport(exportFixtureDir);
  assert.equal(exportManifest.files.length, 3);
  assert.deepEqual(exportManifest.files.map((file) => file.name), ['roles.sql', 'schema.sql', 'data.sql']);
  assert.ok(exportManifest.files.every((file) => /^[a-f0-9]{64}$/.test(file.sha256) && file.size_bytes > 0));
  assert.ok(exportManifest.limitations.some((item) => item.includes('does not parse SQL')));
  await writeFile(join(exportFixtureDir, 'data.sql'), '');
  await assert.rejects(() => verifyManualExport(exportFixtureDir), /empty/);
  await rm(join(exportFixtureDir, 'data.sql'));
  await assert.rejects(() => verifyManualExport(exportFixtureDir), /Missing required/);
  await symlink(join(exportFixtureDir, 'roles.sql'), join(exportFixtureDir, 'data.sql'));
  await assert.rejects(() => verifyManualExport(exportFixtureDir), /non-symlink/);
} finally {
  await rm(exportFixtureDir, { recursive: true, force: true });
}
