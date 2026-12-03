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

async function rpc(endpoint: string, method: string, params: unknown[] = []) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: method, method, params }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(method + " returned HTTP " + response.status);
  const payload = await response.json();
  if (payload?.error) return { result: null, error: payload.error, raw: payload };
  return { result: payload?.result ?? null, error: null, raw: payload };
}

function safeInt(value: unknown): number | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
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
  const endpoint = "https://api.mainnet.solana.com";
  let runId: string | null = null;

  try {
    const { data: provider, error: providerError } = await supabase
      .from("data_providers").select("id").eq("slug", "solana_json_rpc").single();
    if (providerError || !provider) throw new Error("Solana JSON-RPC provider is not registered.");

    const { data: run, error: runError } = await supabase.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "solana_network_metrics_sync",
      status: "running",
      started_at: new Date().toISOString(),
      metadata: {
        provider: "Solana JSON-RPC",
        endpoint,
        cluster: "mainnet-beta",
        methods: ["getHealth", "getEpochInfo", "getBlockHeight", "getVersion", "getRecentPerformanceSamples"],
        scope: "low-frequency network telemetry",
      },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion log: " + runError?.message);
    runId = run.id;

    const [health, epoch, blockHeight, version, samples] = await Promise.all([
      rpc(endpoint, "getHealth"),
      rpc(endpoint, "getEpochInfo", [{ commitment: "finalized" }]),
      rpc(endpoint, "getBlockHeight", [{ commitment: "finalized" }]),
      rpc(endpoint, "getVersion"),
      rpc(endpoint, "getRecentPerformanceSamples", [5]),
    ]);

    if (epoch.error || !epoch.result) throw new Error("getEpochInfo failed: " + JSON.stringify(epoch.error));
    if (blockHeight.error || blockHeight.result === null) throw new Error("getBlockHeight failed: " + JSON.stringify(blockHeight.error));

    const epochInfo = epoch.result as Record<string, unknown>;
    const performance = Array.isArray(samples.result) ? samples.result : [];
    const windowSeconds = performance.reduce((sum: number, item: any) => sum + (Number(item?.samplePeriodSecs) || 0), 0);
    const totalTransactions = performance.reduce((sum: number, item: any) => sum + (Number(item?.numTransactions) || 0), 0);
    const tps = windowSeconds > 0 ? totalTransactions / windowSeconds : null;
    const observedAt = new Date().toISOString();

    const row = {
      cluster: "mainnet-beta",
      rpc_endpoint: endpoint,
      node_health: health.error ? "error: " + String(health.error.message ?? "RPC health error").slice(0, 250) : String(health.result ?? "unknown"),
      block_height: safeInt(blockHeight.result),
      absolute_slot: safeInt(epochInfo.absoluteSlot),
      epoch: safeInt(epochInfo.epoch),
      slot_index: safeInt(epochInfo.slotIndex),
      slots_in_epoch: safeInt(epochInfo.slotsInEpoch),
      transaction_count: safeInt(epochInfo.transactionCount),
      node_version: version.error ? null : (typeof version.result?.["solana-core"] === "string" ? version.result["solana-core"] : null),
      performance_samples: performance,
      performance_window_seconds: windowSeconds > 0 ? windowSeconds : null,
      transactions_per_second: tps,
      raw_epoch_info: epochInfo,
      raw_payload: {
        health: health.raw,
        epoch_info: epoch.raw,
        block_height: blockHeight.raw,
        version: version.raw,
        recent_performance_samples: samples.raw,
      },
      observed_at: observedAt,
    };

    const { error: insertError } = await supabase.from("solana_network_metric_snapshots").insert(row);
    if (insertError) throw new Error("Solana metric snapshot insert failed: " + insertError.message);

    const optionalErrors = [health.error, version.error, samples.error].filter(Boolean);
    const finalStatus = optionalErrors.length ? "completed_with_warnings" : "completed";
    const completedAt = new Date().toISOString();
    const { error: completionError } = await supabase.from("ingestion_runs").update({
      status: finalStatus,
      completed_at: completedAt,
      records_discovered: 1,
      records_processed: 1,
      records_failed: 0,
      error_details: optionalErrors.length ? optionalErrors.map((e: any) => String(e.message ?? "optional RPC method error")).join("; ").slice(0, 4000) : null,
      metadata: {
        provider: "Solana JSON-RPC",
        endpoint,
        cluster: "mainnet-beta",
        methods: ["getHealth", "getEpochInfo", "getBlockHeight", "getVersion", "getRecentPerformanceSamples"],
        summary_view: "v_solana_latest_network_metrics",
        public_rpc_notice: "Shared rate-limited endpoint; no SLA; research telemetry only.",
      },
    }).eq("id", runId);
    if (completionError) throw new Error("Ingestion run completion failed: " + completionError.message);

    return Response.json({
      success: true,
      status: finalStatus,
      provider: "Solana JSON-RPC",
      cluster: "mainnet-beta",
      block_height: row.block_height,
      epoch: row.epoch,
      absolute_slot: row.absolute_slot,
      node_health: row.node_health,
      transactions_per_second: row.transactions_per_second,
      optional_method_warnings: optionalErrors.length,
      ingestion_run_id: runId,
      synchronized_at: completedAt,
    }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("NEXORA Solana network metrics sync failed:", error);
    if (runId) {
      await supabase.from("ingestion_runs").update({
        status: "failed",
        completed_at: new Date().toISOString(),
        records_discovered: 1,
        records_processed: 0,
        records_failed: 1,
        error_details: message.slice(0, 4000),
      }).eq("id", runId);
    }
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, { status: 500, headers: corsHeaders });
  }
});
