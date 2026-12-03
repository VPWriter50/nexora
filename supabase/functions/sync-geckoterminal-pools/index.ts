import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function hasServiceRoleClaim(req: Request): boolean {
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const encoded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=");
    return JSON.parse(atob(padded)).role === "service_role";
  } catch {
    return false;
  }
}

function relationId(pool: any, key: string): string | null {
  return typeof pool?.relationships?.[key]?.data?.id === "string"
    ? pool.relationships[key].data.id
    : null;
}

function numericString(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const s = String(value);
  return Number.isFinite(Number(s)) ? s : null;
}

function safeInt(value: unknown): number | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

function includedById(items: any[], id: string | null): any {
  if (!id) return {};
  return items.find((item: any) => item?.id === id)?.attributes ?? {};
}

function poolRow(pool: any, included: any[], endpointType: "trending" | "new", sourceUrl: string, observedAt: string) {
  const attrs = pool?.attributes ?? {};
  const baseId = relationId(pool, "base_token");
  const quoteId = relationId(pool, "quote_token");
  const dexId = relationId(pool, "dex");
  const base = includedById(included, baseId);
  const quote = includedById(included, quoteId);
  const dex = includedById(included, dexId);
  const transactions = attrs.transactions?.h24 ?? {};
  const poolId = typeof pool?.id === "string" ? pool.id : null;
  const networkId = typeof poolId === "string" && poolId.includes("_") ? poolId.split("_")[0] : relationId(pool, "network");
  const address = typeof attrs.address === "string" ? attrs.address : (poolId?.includes("_") ? poolId.substring(poolId.indexOf("_") + 1) : null);
  const created = typeof attrs.pool_created_at === "string" && Number.isFinite(Date.parse(attrs.pool_created_at)) ? attrs.pool_created_at : null;

  return {
    endpoint_type: endpointType,
    pool_id: poolId,
    network_id: networkId,
    pool_address: address,
    pool_name: typeof attrs.name === "string" ? attrs.name : null,
    dex_id: dexId,
    dex_name: typeof dex.name === "string" ? dex.name : null,
    base_token_id: baseId,
    base_token_address: typeof base.address === "string" ? base.address : null,
    base_token_name: typeof base.name === "string" ? base.name : null,
    base_token_symbol: typeof base.symbol === "string" ? base.symbol : null,
    quote_token_id: quoteId,
    quote_token_address: typeof quote.address === "string" ? quote.address : null,
    quote_token_name: typeof quote.name === "string" ? quote.name : null,
    quote_token_symbol: typeof quote.symbol === "string" ? quote.symbol : null,
    base_token_price_usd: numericString(attrs.base_token_price_usd),
    quote_token_price_usd: numericString(attrs.quote_token_price_usd),
    reserve_in_usd: numericString(attrs.reserve_in_usd),
    volume_24h_usd: numericString(attrs.volume_usd?.h24),
    price_change_24h_percent: numericString(attrs.price_change_percentage?.h24),
    tx_buys_24h: safeInt(transactions.buys),
    tx_sells_24h: safeInt(transactions.sells),
    fdv_usd: numericString(attrs.fdv_usd),
    market_cap_usd: numericString(attrs.market_cap_usd),
    pool_created_at: created,
    included_payload: { base_token: base, quote_token: quote, dex },
    raw_payload: pool,
    source_url: sourceUrl,
    observed_at: observedAt,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Only POST requests are supported." }, { status: 405, headers: corsHeaders });
  if (!hasServiceRoleClaim(req)) return Response.json({ error: "Forbidden: trusted scheduler token required." }, { status: 403, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return Response.json({ error: "Server configuration is missing." }, { status: 500, headers: corsHeaders });

  const supabase = createClient(supabaseUrl, serviceKey);
  let runId: string | null = null;
  let discovered = 0;
  let processed = 0;
  const endpointResults: Record<string, unknown> = {};

  try {
    const { data: provider, error: providerError } = await supabase.from("data_providers")
      .select("id").eq("slug", "geckoterminal").single();
    if (providerError || !provider) throw new Error("GeckoTerminal provider is not registered.");

    const { data: run, error: runError } = await supabase.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "geckoterminal_pool_discovery_sync",
      status: "running",
      started_at: new Date().toISOString(),
      metadata: {
        provider: "GeckoTerminal",
        base_url: "https://api.geckoterminal.com/api/v2",
        endpoints: ["/networks/trending_pools", "/networks/new_pools"],
        request_budget: "2 public API calls per daily run",
        api_key_required: false,
      },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion log: " + runError?.message);
    runId = run.id;

    const observedAt = new Date().toISOString();
    const endpointSpecs = [
      { type: "trending" as const, path: "/networks/trending_pools?include=base_token,quote_token,dex" },
      { type: "new" as const, path: "/networks/new_pools?include=base_token,quote_token,dex" },
    ];
    let endpointFailures = 0;
    const warnings: string[] = [];

    for (const spec of endpointSpecs) {
      const sourceUrl = "https://api.geckoterminal.com/api/v2" + spec.path;
      try {
        const response = await fetch(sourceUrl, {
          headers: { accept: "application/json;version=20230203" },
          signal: AbortSignal.timeout(25000),
        });
        if (!response.ok) throw new Error("HTTP " + response.status + (response.status === 429 ? " rate limit" : ""));
        const payload = await response.json();
        if (!payload || !Array.isArray(payload.data)) throw new Error("Unexpected response: expected data array.");
        const included = Array.isArray(payload.included) ? payload.included : [];
        const valid = payload.data.filter((pool: any) => pool && typeof pool.id === "string" && pool.attributes && typeof pool.attributes === "object");
        discovered += payload.data.length;
        if (valid.length) {
          const rows = valid.map((pool: any) => poolRow(pool, included, spec.type, sourceUrl, observedAt));
          const { error: upsertError } = await supabase.from("geckoterminal_pool_snapshots")
            .upsert(rows, { onConflict: "endpoint_type,pool_id,observed_at" });
          if (upsertError) throw new Error("Snapshot upsert failed: " + upsertError.message);
          processed += rows.length;
        }
        const malformed = payload.data.length - valid.length;
        endpointResults[spec.type] = { discovered: payload.data.length, processed: valid.length, malformed };
        if (malformed > 0) warnings.push(spec.type + ": " + malformed + " malformed pools skipped");
      } catch (error) {
        endpointFailures++;
        const message = error instanceof Error ? error.message : "Unknown endpoint error";
        endpointResults[spec.type] = { error: message };
        warnings.push(spec.type + ": " + message);
      }
    }

    if (processed === 0) throw new Error("No GeckoTerminal pool records were saved. " + warnings.join("; "));
    const completedAt = new Date().toISOString();
    const finalStatus = endpointFailures > 0 || warnings.length > 0 ? "completed_with_warnings" : "completed";
    const { error: completionError } = await supabase.from("ingestion_runs").update({
      status: finalStatus,
      completed_at: completedAt,
      records_discovered: discovered,
      records_processed: processed,
      records_failed: Math.max(discovered - processed, endpointFailures),
      error_details: warnings.length ? warnings.join("; ").slice(0, 4000) : null,
      metadata: {
        provider: "GeckoTerminal",
        endpoints: endpointResults,
        snapshot_table: "geckoterminal_pool_snapshots",
        summary_view: "v_geckoterminal_latest_pool_discovery",
        request_budget: "2 public API calls per daily run",
        beta_notice: "Public API beta; rankings are not project endorsements or security verification.",
      },
    }).eq("id", runId);
    if (completionError) throw new Error("Ingestion run completion failed: " + completionError.message);

    return Response.json({
      success: endpointFailures === 0 && warnings.length === 0,
      status: finalStatus,
      provider: "GeckoTerminal",
      records_discovered: discovered,
      pool_snapshots_saved: processed,
      endpoint_results: endpointResults,
      ingestion_run_id: runId,
      synchronized_at: completedAt,
    }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("NEXORA GeckoTerminal sync failed:", error);
    if (runId) await supabase.from("ingestion_runs").update({
      status: "failed",
      completed_at: new Date().toISOString(),
      records_discovered: discovered,
      records_processed: processed,
      records_failed: Math.max(discovered - processed, 1),
      error_details: message.slice(0, 4000),
    }).eq("id", runId);
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, { status: 500, headers: corsHeaders });
  }
});
