import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function trusted(req: Request): boolean {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : auth.trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const encoded = parts[1].replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    return JSON.parse(atob(encoded)).role === "service_role";
  } catch { return false; }
}

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const chains = [
  { chain_id: 1, chain_name: "Ethereum" },
  { chain_id: 10, chain_name: "OP Mainnet" },
  { chain_id: 100, chain_name: "Gnosis" },
  { chain_id: 42161, chain_name: "Arbitrum One" },
];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers });
  if (!trusted(req)) return Response.json({ error: "Forbidden" }, { status: 403, headers });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const apiKey = Deno.env.get("BLOCKSCOUT_API_KEY")?.trim();
  if (!url || !serviceKey) return Response.json({ error: "Supabase server configuration missing" }, { status: 500, headers });
  if (!apiKey || !apiKey.startsWith("proapi_")) return Response.json({ error: "BLOCKSCOUT_API_KEY missing or invalid format" }, { status: 503, headers });

  const db = createClient(url, serviceKey);
  const { data: provider, error: providerError } = await db.from("data_providers").select("id").eq("slug", "blockscout_api").single();
  if (providerError || !provider) return Response.json({ error: "Blockscout provider registry row missing" }, { status: 500, headers });

  const results: Array<Record<string, unknown>> = [];
  let processed = 0;
  let failed = 0;

  for (const chain of chains) {
    try {
      const response = await fetch("https://api.blockscout.com/" + chain.chain_id + "/api/v2/stats", {
        headers: { "Authorization": "Bearer " + apiKey, "Accept": "application/json" },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) {
        failed++;
        results.push({ chain_id: chain.chain_id, chain_name: chain.chain_name, http_status: response.status, outcome: "unavailable_or_not_supported" });
      } else {
        const payload = await response.json();
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("Unexpected stats response shape");
        const row = {
          provider_id: provider.id,
          chain_id: chain.chain_id,
          chain_name: chain.chain_name,
          total_blocks: numeric(payload.total_blocks),
          total_transactions: numeric(payload.total_transactions),
          total_addresses: numeric(payload.total_addresses),
          average_block_time: numeric(payload.average_block_time),
          coin_price: numeric(payload.coin_price),
          market_cap: numeric(payload.market_cap),
          raw_payload: payload,
          observed_at: new Date().toISOString(),
        };
        const { error } = await db.from("blockscout_chain_stats_snapshots").insert(row);
        if (error) throw new Error("Snapshot insert failed: " + error.message);
        processed++;
        results.push({ chain_id: chain.chain_id, chain_name: chain.chain_name, http_status: response.status, outcome: "stored" });
      }
    } catch (error) {
      failed++;
      results.push({ chain_id: chain.chain_id, chain_name: chain.chain_name, outcome: "error", detail: error instanceof Error ? error.name : "request_error" });
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  return Response.json({
    success: failed === 0,
    provider: "blockscout_api",
    processed,
    failed,
    results,
    note: "Internal research snapshots only; no public display or redistribution enabled.",
  }, { headers });
});