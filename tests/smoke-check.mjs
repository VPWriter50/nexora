import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const home = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const research = readFileSync(new URL('../web/research.html', import.meta.url), 'utf8');
const portfolio = readFileSync(new URL('../web/portfolio.html', import.meta.url), 'utf8');

for (const token of [
  "createClient", "tokens", "ecosystems", "token_market_snapshots",
  "ecosystem_metrics_snapshots", "projects", "market-search",
  "ecosystem-search", "project-search", "const esc=", "research.html", "portfolio.html"
]) assert.ok(home.includes(token), `Missing dashboard feature: ${token}`);

assert.ok(home.includes('sb_publishable_'), 'Expected public publishable key');
for (const html of [home, research, portfolio]) {
  assert.ok(!/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(html), 'Privileged server key must never appear in browser code');
  const openTag = '<script type="module">';
  const start = html.indexOf(openTag);
  const end = html.indexOf('</script>', start);
  assert.ok(start >= 0 && end > start, 'Expected module script');
  const moduleSource = html.slice(start + openTag.length, end);
  const compilable = moduleSource.replace(/import\s+\{\s*createClient\s*\}\s+from\s+['"][^'"]+['"];\s*/, '');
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

console.log('NEXORA dashboard, research and portfolio smoke checks passed.');
