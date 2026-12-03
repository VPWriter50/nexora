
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
    const claims = JSON.parse(atob(padded));
    return claims.role === "service_role";
  } catch {
    return false;
  }
}

async function fetchJson(url: string): Promise<any> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error("HTTP " + response.status + " from " + url);
  return await response.json();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return Response.json({ error: "Only POST requests are supported." }, { status: 405, headers: corsHeaders });
  }
  if (!hasServiceRoleClaim(req)) {
    return Response.json({ error: "Forbidden: trusted scheduler token required." }, { status: 403, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return Response.json({ error: "Server configuration is missing." }, { status: 500, headers: corsHeaders });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  let runId: string | null = null;
  let discovered = 0;
  let processed = 0;

  try {
    const { data: provider, error: providerError } = await supabase
      .from("data_providers").select("id").eq("slug", "defillama").single();
    if (providerError || !provider) throw new Error("DefiLlama provider is not registered.");

    const startedAt = new Date().toISOString();
    const { data: run, error: runError } = await supabase
      .from("ingestion_runs")
      .insert({
        provider_id: provider.id,
        run_type: "global_market_metrics_sync",
        status: "running",
        started_at: startedAt,
        metadata: {
          provider: "DefiLlama",
          endpoints: ["/v2/chains", "https://stablecoins.llama.fi/stablecoins", "/overview/dexs"],
          storage: "public.global_market_metrics_snapshots",
        },
      }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion log: " + runError?.message);
    runId = run.id;

    const endpoints = [
      { key: "chains", url: "https://api.llama.fi/v2/chains" },
      { key: "stablecoins", url: "https://stablecoins.llama.fi/stablecoins" },
      { key: "dex", url: "https://api.llama.fi/overview/dexs" },
    ] as const;
    const results = await Promise.allSettled(endpoints.map((item) => fetchJson(item.url)));
    const failures: string[] = [];
    const byKey: Record<string, any> = {};
    results.forEach((result, index) => {
      if (result.status === "fulfilled") byKey[endpoints[index].key] = result.value;
      else failures.push(endpoints[index].key + ": " + String(result.reason));
    });

    const observedAt = new Date().toISOString();
    const rows: any[] = [];
    const sourceBase = "https://api-docs.defillama.com/";

    if (byKey.chains) {
      const chains = Array.isArray(byKey.chains) ? byKey.chains : [];
      discovered += chains.length;
      const valid = chains.filter((x: any) => Number.isFinite(Number(x?.tvl)) && Number(x.tvl) >= 0);
      const total = valid.reduce((sum: number, x: any) => sum + Number(x.tvl), 0);
      rows.push({
        provider_id: provider.id,
        metric_name: "tracked_chain_tvl_sum_usd",
        metric_value: total,
        metric_unit: "USD",
        observed_at: observedAt,
        source_url: "https://api.llama.fi/v2/chains",
        metadata: {
          chain_count: valid.length,
          aggregation_method: "sum of provider-reported chain TVL",
          methodology_note: "Chain-level TVL aggregation; may differ from protocol TVL due to provider methodology and cross-chain accounting.",
        },
      });
      rows.push({
        provider_id: provider.id,
        metric_name: "tracked_chain_count",
        metric_value: valid.length,
        metric_unit: "chains",
        observed_at: observedAt,
        source_url: "https://api.llama.fi/v2/chains",
        metadata: { provider_record_count: chains.length },
      });
    }

    if (byKey.stablecoins) {
      const assets = Array.isArray(byKey.stablecoins?.peggedAssets) ? byKey.stablecoins.peggedAssets : [];
      discovered += assets.length;
      const valid = assets.filter((x: any) => Number.isFinite(Number(x?.circulating?.peggedUSD)) && Number(x.circulating.peggedUSD) >= 0);
      const total = valid.reduce((sum: number, x: any) => sum + Number(x.circulating.peggedUSD), 0);
      rows.push({
        provider_id: provider.id,
        metric_name: "stablecoin_circulating_supply_usd",
        metric_value: total,
        metric_unit: "USD",
        observed_at: observedAt,
        source_url: "https://stablecoins.llama.fi/stablecoins",
        metadata: { asset_count: valid.length, aggregation_method: "sum of peggedUSD circulating supply" },
      });
      rows.push({
        provider_id: provider.id,
        metric_name: "stablecoin_asset_count",
        metric_value: valid.length,
        metric_unit: "assets",
        observed_at: observedAt,
        source_url: "https://stablecoins.llama.fi/stablecoins",
        metadata: { provider_record_count: assets.length },
      });
    }

    if (byKey.dex) {
      const chart = Array.isArray(byKey.dex?.totalDataChart) ? byKey.dex.totalDataChart : [];
      discovered += chart.length;
      const points = chart.filter((p: any) =>
        Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])) && Number(p[1]) >= 0
      ).sort((a: any, b: any) => Number(b[0]) - Number(a[0]));
      if (points.length) {
        const latest = points[0];
        rows.push({
          provider_id: provider.id,
          metric_name: "dex_volume_latest_daily_usd",
          metric_value: Number(latest[1]),
          metric_unit: "USD",
          observed_at: observedAt,
          source_url: "https://api.llama.fi/overview/dexs",
          metadata: {
            period_end: new Date(Number(latest[0]) * 1000).toISOString(),
            granularity: "daily",
            is_live_tick: false,
          },
        });
      } else {
        failures.push("dex: no valid daily volume points returned");
      }
    }

    if (!rows.length) throw new Error("No valid market metric datasets were returned. " + failures.join("; "));
    const { error: insertError } = await supabase.from("global_market_metrics_snapshots").insert(rows);
    if (insertError) throw new Error("Metric snapshot insert failed: " + insertError.message);
    processed = rows.length;

    const completedAt = new Date().toISOString();
    const finalStatus = failures.length ? "completed_with_warnings" : "completed";
    const { error: completionError } = await supabase.from("ingestion_runs").update({
      status: finalStatus,
      completed_at: completedAt,
      records_discovered: discovered,
      records_processed: processed,
      records_failed: failures.length,
      error_details: failures.length ? failures.join(" | ").slice(0, 4000) : null,
      metadata: {
        provider: "DefiLlama",
        datasets_saved: rows.map((row) => row.metric_name),
        partial_failures: failures,
      },
    }).eq("id", runId);
    if (completionError) throw new Error("Ingestion log update failed: " + completionError.message);

    return Response.json({
      success: failures.length === 0,
      status: finalStatus,
      provider: "DefiLlama",
      datasets_saved: rows.map((row) => row.metric_name),
      records_discovered: discovered,
      metric_snapshots_saved: processed,
      records_failed: failures.length,
      failures,
      ingestion_run_id: runId,
      synchronized_at: completedAt,
    }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("NEXORA global market metrics sync failed:", error);
    if (runId) {
      await supabase.from("ingestion_runs").update({
        status: "failed",
        completed_at: new Date().toISOString(),
        records_discovered: discovered,
        records_processed: processed,
        records_failed: Math.max(discovered - processed, 1),
        error_details: message.slice(0, 4000),
      }).eq("id", runId);
    }
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, {
      status: 500,
      headers: corsHeaders,
    });
  }
});
