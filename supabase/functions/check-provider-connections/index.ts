import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function isServiceRole(req: Request): boolean {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : auth.trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = parts[1].replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    return JSON.parse(atob(payload)).role === "service_role";
  } catch { return false; }
}

async function save(db: ReturnType<typeof createClient>, provider_slug: string, http_status: number | null, authenticated: boolean, outcome: string, safe_detail: string | null, metadata: Record<string, unknown> = {}) {
  const { error } = await db.from("provider_connection_checks").insert({
    provider_slug, http_status, authenticated, outcome, safe_detail, metadata
  });
  if (error) throw new Error("Could not save provider check: " + error.message);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers: cors });
  if (!isServiceRole(req)) return Response.json({ error: "Forbidden" }, { status: 403, headers: cors });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return Response.json({ error: "Supabase server configuration missing" }, { status: 500, headers: cors });
  const db = createClient(supabaseUrl, serviceKey);
  const results: Record<string, unknown> = {};

  const blockscoutKey = Deno.env.get("BLOCKSCOUT_API_KEY")?.trim();
  if (!blockscoutKey) {
    await save(db, "blockscout_api", null, false, "missing_secret", "BLOCKSCOUT_API_KEY is not available to this Edge Function");
    results.blockscout = { outcome: "missing_secret" };
  } else if (!blockscoutKey.startsWith("proapi_")) {
    await save(db, "blockscout_api", null, false, "invalid_key_format", "Expected a Blockscout Pro API key prefix");
    results.blockscout = { outcome: "invalid_key_format" };
  } else {
    try {
      const response = await fetch("https://api.blockscout.com/1/api/v2/blocks/1", {
        headers: { "Authorization": "Bearer " + blockscoutKey, "Accept": "application/json" },
        signal: AbortSignal.timeout(12000),
      });
      const authenticated = response.status !== 401 && response.status !== 403;
      const outcome = response.ok ? "authenticated" : authenticated ? "reachable_non_success" : "authentication_failed";
      await save(db, "blockscout_api", response.status, authenticated, outcome,
        response.ok ? "Blockscout Pro API returned a successful block response" : "Blockscout Pro API returned HTTP " + response.status,
        { chain_id: 1, endpoint: "GET /{chain_id}/api/v2/blocks/{block_number}" });
      results.blockscout = { http_status: response.status, outcome };
    } catch (error) {
      const detail = error instanceof Error ? error.name : "request_error";
      await save(db, "blockscout_api", null, false, "request_error", detail);
      results.blockscout = { outcome: "request_error", detail };
    }
  }

  const graphKey = Deno.env.get("GRAPH_API_KEY")?.trim();
  if (!graphKey) {
    await save(db, "the_graph_gateway", null, false, "missing_secret", "GRAPH_API_KEY is not available to this Edge Function");
    results.the_graph = { outcome: "missing_secret" };
  } else {
    try {
      const response = await fetch("https://gateway.thegraph.com/api/subgraphs/id/DZz4kDTdmzWLWsV373w2bSmoar3umKKH9y82SUKr5qmp", {
        method: "POST",
        headers: { "Authorization": "Bearer " + graphKey, "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ query: "{ graphNetworks(first: 1) { id } }" }),
        signal: AbortSignal.timeout(15000),
      });
      let body: any = null;
      try { body = await response.json(); } catch { body = null; }
      const hasGraphErrors = Array.isArray(body?.errors) && body.errors.length > 0;
      const authenticated = response.status !== 401 && response.status !== 403;
      const outcome = response.ok && !hasGraphErrors && Array.isArray(body?.data?.graphNetworks)
        ? "authenticated" : !authenticated ? "authentication_failed" : hasGraphErrors ? "graphql_error" : "reachable_non_success";
      const graphError = hasGraphErrors ? String(body.errors[0]?.message ?? "GraphQL error").slice(0, 400) : null;
      const detail = outcome === "authenticated" ? "The Graph Foundation Gateway returned a valid GraphQL data response"
        : hasGraphErrors ? "GraphQL response: " + graphError
        : "The Graph Foundation Gateway returned HTTP " + response.status;
      await save(db, "the_graph_gateway", response.status, authenticated, outcome, detail,
        { endpoint: "Foundation Gateway", probe: "graphNetworks(first:1)" });
      results.the_graph = { http_status: response.status, outcome };
    } catch (error) {
      const detail = error instanceof Error ? error.name : "request_error";
      await save(db, "the_graph_gateway", null, false, "request_error", detail);
      results.the_graph = { outcome: "request_error", detail };
    }
  }

  return Response.json({ success: true, results }, { headers: cors });
});