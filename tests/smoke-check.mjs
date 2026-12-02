import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const home = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const research = readFileSync(new URL('../web/research.html', import.meta.url), 'utf8');
const portfolio = readFileSync(new URL('../web/portfolio.html', import.meta.url), 'utf8');
const workspace = readFileSync(new URL('../web/watchlists.html', import.meta.url), 'utf8');
const workspaceSql = readFileSync(new URL('../supabase/proposed/user-workspace.sql', import.meta.url), 'utf8');

for (const token of [
  "createClient", "tokens", "ecosystems", "token_market_snapshots",
  "ecosystem_metrics_snapshots", "projects", "market-search",
  "ecosystem-search", "project-search", "const esc=", "research.html", "portfolio.html"
]) assert.ok(home.includes(token), `Missing dashboard feature: ${token}`);

assert.ok(home.includes('sb_publishable_'), 'Expected public publishable key');
for (const html of [home, research, portfolio, workspace]) {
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
  '../supabase/functions/sync-defillama-chains/index.ts'
]) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.ok(source.includes('claims.role === "service_role"'), 'Ingestion function must require service_role JWT claim');
  assert.ok(source.includes('authorization.replace(/^Bearer\\s+/i'), 'Ingestion function must parse the standard Bearer header');
  assert.ok(source.includes('Forbidden: ingestion requires a service-role scheduler token.'), 'Ingestion function must reject ordinary users');
}
console.log('NEXORA dashboard, research, portfolio, workspace and ingestion-guard smoke checks passed.');
