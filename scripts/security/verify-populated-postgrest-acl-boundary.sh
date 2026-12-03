#!/usr/bin/env bash
# NEXORA populated-data PostgREST ACL smoke test.
# Run ONLY against the isolated restored rehearsal database, never production.
# Required env: PGRST_URL, NEXORA_ANON_KEY
# Optional env: NEXORA_AUTHENTICATED_JWT
set -Eeuo pipefail

: "${PGRST_URL:?Set PGRST_URL to the local rehearsal PostgREST base URL}"
: "${NEXORA_ANON_KEY:?Set NEXORA_ANON_KEY to the rehearsal anon/publishable key}"

if [[ "${PGRST_URL}" == *"supabase.co"* || "${PGRST_URL}" == *"supabase.com"* ]]; then
  echo "ABORT: this script is for the isolated local rehearsal only; refusing hosted Supabase URL." >&2
  exit 2
fi

BASE="${PGRST_URL%/}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

pass() { printf 'PASS: %s\n' "$1"; }
fail() { printf 'FAIL: %s\n' "$1" >&2; exit 1; }

request() {
  local name="$1" path="$2" key="$3" jwt="${4:-}"
  local code
  local -a headers
  headers=(-H "apikey: $key" -H "Accept: application/json")
  if [[ -n "$jwt" ]]; then headers+=(-H "Authorization: Bearer $jwt")
  else headers+=(-H "Authorization: Bearer $key")
  fi
  code="$(curl --silent --show-error --output "$TMP/$name.body" --write-out '%{http_code}' "${headers[@]}" "$BASE/$path")" || fail "$name transport error"
  printf '%s\n' "$code" > "$TMP/$name.code"
}

expect_populated_200() {
  local name="$1" path="$2"
  request "$name" "$path" "$NEXORA_ANON_KEY"
  local code
  code="$(cat "$TMP/$name.code")"
  [[ "$code" == "200" ]] || { cat "$TMP/$name.body" >&2; fail "$name expected HTTP 200, got $code"; }
  python3 - "$TMP/$name.body" <<'PY' || fail "$name returned invalid/empty JSON array"
import json,sys
with open(sys.argv[1], encoding="utf-8") as f: value=json.load(f)
if not isinstance(value,list) or not value:
    raise SystemExit(1)
PY
  pass "$name returns HTTP 200 with at least one row"
}

expect_denied() {
  local name="$1" path="$2" key="$3" jwt="${4:-}"
  request "$name" "$path" "$key" "$jwt"
  local code
  code="$(cat "$TMP/$name.code")"
  [[ "$code" == "401" || "$code" == "403" ]] || { cat "$TMP/$name.body" >&2; fail "$name expected 401/403, got $code"; }
  pass "$name denied (HTTP $code)"
}

echo "Target: $BASE"
expect_populated_200 ecosystems "ecosystems?select=id,name,category,gecko_id,token_symbol&limit=3"
expect_populated_200 ecosystem_metrics "ecosystem_metrics_snapshots?select=ecosystem_id,metric_name,metric_value,metric_unit,observed_at&limit=3"
expect_populated_200 tokens "tokens?select=id,name,symbol,blockchain,listing_status,coingecko_id,circulating_supply,official_reported_circulating_supply,adjusted_circulating_supply,adjusted_supply_status,supply_methodology,supply_observed_at&limit=3"
expect_populated_200 token_market_snapshots "token_market_snapshots?select=token_id,price_usd,market_cap_usd,volume_24h_usd,price_change_24h_percent,circulating_supply,total_supply,max_supply,observed_at&limit=3"

expect_denied anon_projects "projects?select=*&limit=1" "$NEXORA_ANON_KEY"
expect_denied anon_helper_rpc "rpc/rls_auto_enable" "$NEXORA_ANON_KEY"

if [[ -n "${NEXORA_AUTHENTICATED_JWT:-}" ]]; then
  expect_denied authenticated_tokens "tokens?select=*&limit=1" "$NEXORA_ANON_KEY" "$NEXORA_AUTHENTICATED_JWT"
  expect_denied authenticated_helper_rpc "rpc/rls_auto_enable" "$NEXORA_ANON_KEY" "$NEXORA_AUTHENTICATED_JWT"
else
  echo "SKIP: authenticated negative tests (set NEXORA_AUTHENTICATED_JWT to a rehearsal-only JWT)"
fi

echo "RESULT: all executed populated-data PostgREST ACL checks passed."
