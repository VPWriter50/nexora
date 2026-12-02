import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const required = [
  "createClient", "tokens", "ecosystems", "token_market_snapshots",
  "ecosystem_metrics_snapshots", "projects", "market-search",
  "ecosystem-search", "project-search", "function esc"
];
for (const token of required) assert.ok(html.includes(token), `Missing expected dashboard feature: ${token}`);
assert.ok(html.includes('sb_publishable_'), 'Expected a public publishable key configuration');
assert.ok(!/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(html), 'A privileged server key must never appear in browser code');
assert.ok(!/innerHTML\s*=\s*[^\n]*\b(t\.name|p\.name|e\.name)\b/.test(html), 'Database fields must not be interpolated directly into HTML');
console.log('NEXORA dashboard smoke checks passed.');
