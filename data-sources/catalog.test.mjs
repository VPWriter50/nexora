import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync(new URL("./catalog.json", import.meta.url), "utf8"));

test("catalog defaults to withheld pending rights review", () => {
  assert.equal(catalog.default_release_state, "withheld_pending_rights_review");
  assert.ok(Array.isArray(catalog.sources) && catalog.sources.length >= 5);
});

test("every source has provenance, next action and explicit rights state", () => {
  for (const source of catalog.sources) {
    assert.ok(source.id && source.name && source.category, source.id);
    assert.ok(Array.isArray(source.datasets) && source.datasets.length > 0, source.id);
    assert.ok(Array.isArray(source.official_urls) && source.official_urls.every(url => url.startsWith("https://")), source.id);
    assert.ok(source.next_action, source.id);
    for (const key of ["public_display", "commercial_use", "redistribution", "caching", "historical_storage", "derived_analytics", "ai_processing"]) {
      assert.ok(Object.hasOwn(source, key), source.id + ": " + key);
    }
  }
});

test("no source is accidentally marked as approved for unrestricted public redistribution", () => {
  for (const source of catalog.sources) {
    assert.notEqual(source.redistribution, "approved");
    assert.notEqual(source.public_display, "approved");
    assert.notEqual(source.commercial_use, "approved");
  }
});

test("Castle Labs is explicitly restricted against bulk redistribution", () => {
  const source = catalog.sources.find(item => item.id === "castle_labs_open_data");
  assert.ok(source);
  assert.equal(source.redistribution, "bulk_redistribution_not_permitted");
});

test("AWS public blockchain inventory has complete maintainer coverage for all 14 datasets", () => {
  const source = catalog.sources.find(item => item.id === "aws_public_blockchain_data");
  assert.ok(source);
  assert.equal(source.datasets.length, 14);
  assert.equal(new Set(source.datasets).size, 14);
  assert.deepEqual(
    [...Object.keys(source.maintainers ?? {})].sort(),
    [...source.datasets].sort()
  );
  for (const maintainer of Object.values(source.maintainers)) {
    assert.ok(typeof maintainer === "string" && maintainer.trim().length > 0);
  }
});

test("AWS dataset inventory remains research-only until rights are explicitly approved", () => {
  const source = catalog.sources.find(item => item.id === "aws_public_blockchain_data");
  assert.ok(source);
  for (const key of ["public_display", "commercial_use", "redistribution", "caching", "historical_storage", "derived_analytics", "ai_processing"]) {
    assert.equal(source[key], "not_approved", key);
  }
  assert.equal(source.licence_status, "dataset_specific_rights_review_required");
});
