import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("all primary navigation destinations resolve to unique page sections", () => {
  const nav = [...html.matchAll(/<button class="nav[^"]*" data-page="([^"]+)"/g)].map((m) => m[1]);
  const sections = new Set([...html.matchAll(/<section[^>]*id="([^"]+)"/g)].map((m) => m[1]));
  assert.ok(nav.length >= 20);
  assert.equal(new Set(nav).size, nav.length);
  for (const id of nav) assert.ok(sections.has(id), `missing page section: ${id}`);
});
test("public browser client contains only a publishable Supabase key", () => {
  const match = html.match(/const NEXORA_SUPABASE_KEY\s*=\s*["']([^"']+)["']/);
  assert.ok(match);
  assert.ok(match[1].startsWith("sb_publishable_"));
  assert.doesNotMatch(html, /SUPABASE_SERVICE_ROLE_KEY|sb_secret_[A-Za-z0-9_-]+/i);
});
test("restricted provider datasets are not queried by the public browser", () => {
  assert.doesNotMatch(html, /api\.llama\.fi|api\.coingecko\.com/i);
  assert.doesNotMatch(html, /token_market_snapshots|ecosystem_metrics_snapshots|v_research_project_metrics/);
});
test("external links opening new tabs use noopener protection", () => {
  const anchors = [...html.matchAll(/<a\b[^>]*>/gi)].map((m) => m[0]);
  const externalNewTabs = anchors.filter((a) => /\btarget=["']_blank["']/i.test(a));
  assert.ok(externalNewTabs.length > 0);
  for (const anchor of externalNewTabs) assert.match(anchor, /\brel=["'][^"']*noopener/i);
});
test("public reference metrics carry adjacent provider attribution", () => {
  assert.match(html, /id="fearGreedValue"[\s\S]{0,500}Source: Alternative\.me/i);
  assert.match(html, /id="usdInrRate"[\s\S]{0,500}Source: Frankfurter/i);
});
test("responsive shell and safe local-draft safeguards remain present", () => {
  assert.match(html, /@media\s*\(max-width:\s*720px\)/);
  assert.match(html, /mobile-bottom-nav/);
  assert.match(html, /mobile-more-sheet/);
  assert.match(html, /function escapeHtml\s*\(/);
  assert.ok((html.match(/escapeHtml\(/g) ?? []).length > 10);
  assert.match(html, /new AbortController\(/);
  assert.match(html, /15000/);
});
test("document has no duplicate IDs and inline scripts parse", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter((s) => s.trim());
  assert.ok(scripts.length > 0);
  for (const script of scripts) assert.doesNotThrow(() => new Function(script));
});
