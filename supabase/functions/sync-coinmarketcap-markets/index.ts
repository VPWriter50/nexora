import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function hasServiceRoleClaim(req: Request): boolean {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const encoded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")));
    return claims.role === "service_role";
  } catch { return false; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Only POST is supported." }, { status: 405, headers: corsHeaders });
  if (!hasServiceRoleClaim(req)) return Response.json({ error: "Forbidden: service-role scheduler token required." }, { status: 403, headers: corsHeaders });

  let supabase: ReturnType<typeof createClient> | null = null;
  let runId: string | null = null;
  let discovered = 0;
  let processed = 0;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const cmcKey = Deno.env.get("COINMARKETCAP_API_KEY");
    if (!supabaseUrl || !serviceKey) throw new Error("Supabase server configuration is missing.");
    if (!cmcKey) throw new Error("COINMARKETCAP_API_KEY secret is not configured. Add it in Supabase Edge Function secrets before running ingestion.");

    supabase = createClient(supabaseUrl, serviceKey);
    const { data: provider, error: providerError } = await supabase
      .from("data_providers").select("id").eq("slug", "coinmarketcap").single();
    if (providerError || !provider) throw new Error("CoinMarketCap provider is not registered.");

    const { data: run, error: runError } = await supabase.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "token_market_sync",
      status: "running",
      started_at: new Date().toISOString(),
      records_discovered: 0,
      records_processed: 0,
      records_failed: 0,
      metadata: { provider: "CoinMarketCap", endpoint: "/v3/cryptocurrency/listings/latest", limit: 250, convert: "USD", matching: "existing NEXORA token symbols only; ambiguous symbols skipped" },
    }).select("id").single();
    if (runError || !run) throw new Error(`Could not create ingestion run: ${runError?.message ?? "unknown error"}`);
    runId = run.id;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let response: Response;
    try {
      response = await fetch("https://pro-api.coinmarketcap.com/v3/cryptocurrency/listings/latest?start=1&limit=250&convert=USD", {
        headers: { "X-CMC_PRO_API_KEY": cmcKey, "Accept": "application/json" },
        signal: controller.signal,
      });
    } finally { clearTimeout(timeout); }
    if (!response.ok) throw new Error(`CoinMarketCap API returned HTTP ${response.status}; check key, plan access and rate limits.`);
    const payload = await response.json();
    if (!Array.isArray(payload?.data)) throw new Error("Unexpected CoinMarketCap listings response.");
    const assets = payload.data.filter((a: any) => typeof a.symbol === "string" && a.symbol.trim() && Array.isArray(a.quote) && Number.isFinite(a.quote[0]?.price));
    discovered = assets.length;

    const symbols = [...new Set(assets.map((a: any) => a.symbol.trim().toUpperCase()))];
    const { data: tokens, error: tokenError } = await supabase.from("tokens").select("id,symbol").in("symbol", symbols);
    if (tokenError) throw new Error(`NEXORA token lookup failed: ${tokenError.message}`);

    const bySymbol = new Map<string, string[]>();
    for (const token of tokens ?? []) {
      const key = (token.symbol ?? "").trim().toUpperCase();
      if (!key) continue;
      bySymbol.set(key, [...(bySymbol.get(key) ?? []), token.id]);
    }

    const observedAt = new Date().toISOString();
    const rows = assets.flatMap((asset: any) => {
      const ids = bySymbol.get(asset.symbol.trim().toUpperCase()) ?? [];
      if (ids.length !== 1) return [];
      const quote = asset.quote[0];
      return [{
        token_id: ids[0],
        provider_id: provider.id,
        price_usd: quote.price,
        market_cap_usd: quote.market_cap ?? null,
        volume_24h_usd: quote.volume_24h ?? null,
        price_change_24h_percent: quote.percent_change_24h ?? null,
        circulating_supply: asset.circulating_supply ?? null,
        total_supply: asset.total_supply ?? null,
        max_supply: asset.max_supply ?? null,
        observed_at: observedAt,
        raw_payload: { cmc_id: asset.id, name: asset.name, symbol: asset.symbol, slug: asset.slug, cmc_rank: asset.cmc_rank, last_updated: asset.last_updated, quote },
      }];
    });

    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500);
      const { error } = await supabase.from("token_market_snapshots").insert(batch);
      if (error) throw new Error(`Market snapshot insert failed: ${error.message}`);
      processed += batch.length;
    }

    const completedAt = new Date().toISOString();
    const ambiguousOrUnmatched = Math.max(discovered - processed, 0);
    const status = ambiguousOrUnmatched ? "completed_with_warnings" : "completed";
    const { error: finishError } = await supabase.from("ingestion_runs").update({
      status, completed_at: completedAt, records_discovered: discovered,
      records_processed: processed, records_failed: ambiguousOrUnmatched,
      metadata: { provider: "CoinMarketCap", endpoint: "/v3/cryptocurrency/listings/latest", requested_limit: 250, matched_unique_tokens: processed, skipped_unmatched_or_ambiguous_symbols: ambiguousOrUnmatched, api_credit_count: payload?.status?.credit_count ?? null, api_timestamp: payload?.status?.timestamp ?? null },
    }).eq("id", runId);
    if (finishError) throw new Error(`Could not complete ingestion log: ${finishError.message}`);

    return Response.json({ success: true, status, provider: "CoinMarketCap", records_discovered: discovered, market_snapshots_saved: processed, skipped_unmatched_or_ambiguous: ambiguousOrUnmatched, ingestion_run_id: runId, synchronized_at: completedAt }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("NEXORA CoinMarketCap ingestion failed:", message);
    if (supabase && runId) {
      await supabase.from("ingestion_runs").update({
        status: "failed", completed_at: new Date().toISOString(),
        records_discovered: discovered, records_processed: processed,
        records_failed: Math.max(discovered - processed, 1), error_details: message,
      }).eq("id", runId);
    }
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, { status: 500, headers: corsHeaders });
  }
});
