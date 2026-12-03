import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function hasServiceRoleClaim(req: Request): boolean {
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\\s+/i, "").trim();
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

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function statusOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 2 ? n : null;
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
      .from("data_providers").select("id").eq("slug", "etherscan_v2").single();
    if (providerError || !provider) throw new Error("Etherscan V2 provider is not registered.");

    const startedAt = new Date().toISOString();
    const { data: run, error: runError } = await supabase.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "etherscan_chain_catalog_sync",
      status: "running",
      started_at: startedAt,
      metadata: {
        provider: "Etherscan API V2",
        endpoint: "https://api.etherscan.io/v2/chainlist",
        storage: "public.etherscan_chain_catalog_snapshots",
        attribution: "Powered by Etherscan.io APIs",
        api_key_required: false,
        scope: "chain registry metadata only",
      },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion log: " + runError?.message);
    runId = run.id;

    const response = await fetch("https://api.etherscan.io/v2/chainlist", {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      const body = (await response.text()).slice(0, 500);
      throw new Error("Etherscan chain registry returned HTTP " + response.status + (body ? ": " + body : ""));
    }

    const payload = await response.json();
    if (!payload || !Array.isArray(payload.result)) {
      throw new Error("Unexpected Etherscan chain registry response: expected result array.");
    }
    discovered = payload.result.length;
    if (!discovered) throw new Error("Etherscan returned an empty chain registry; refusing empty successful sync.");

    const observedAt = new Date().toISOString();
    const valid = payload.result.filter((chain: any) =>
      chain && (typeof chain.chainid === "string" || typeof chain.chainid === "number") &&
      textOrNull(chain.chainname) !== null
    );
    const rows = valid.map((chain: any) => ({
      chain_id: String(chain.chainid),
      chain_name: textOrNull(chain.chainname)!,
      block_explorer_url: textOrNull(chain.blockexplorer),
      api_url: textOrNull(chain.apiurl),
      provider_status: statusOrNull(chain.status),
      provider_comment: textOrNull(chain.comment),
      raw_payload: chain,
      source_url: "https://api.etherscan.io/v2/chainlist",
      observed_at: observedAt,
    }));
    if (!rows.length) throw new Error("Etherscan response contained no structurally valid chain records.");

    const { error: upsertError } = await supabase.from("etherscan_chain_catalog_snapshots")
      .upsert(rows, { onConflict: "chain_id,observed_at" });
    if (upsertError) throw new Error("Etherscan chain catalog upsert failed: " + upsertError.message);
    processed = rows.length;

    const invalidCount = discovered - valid.length;
    const completedAt = new Date().toISOString();
    const finalStatus = invalidCount > 0 ? "completed_with_warnings" : "completed";
    const { error: completionError } = await supabase.from("ingestion_runs").update({
      status: finalStatus,
      completed_at: completedAt,
      records_discovered: discovered,
      records_processed: processed,
      records_failed: invalidCount,
      error_details: invalidCount ? invalidCount + " malformed chain records skipped." : null,
      metadata: {
        provider: "Etherscan API V2",
        endpoint: "https://api.etherscan.io/v2/chainlist",
        snapshot_table: "etherscan_chain_catalog_snapshots",
        summary_view: "v_etherscan_latest_chain_catalog",
        attribution: "Powered by Etherscan.io APIs",
        scope: "chain registry metadata only; not on-chain activity",
      },
    }).eq("id", runId);
    if (completionError) throw new Error("Ingestion run completion failed: " + completionError.message);

    return Response.json({
      success: invalidCount === 0,
      status: finalStatus,
      provider: "Etherscan API V2",
      records_discovered: discovered,
      chain_snapshots_saved: processed,
      malformed_records_skipped: invalidCount,
      summary_view: "v_etherscan_latest_chain_catalog",
      ingestion_run_id: runId,
      synchronized_at: completedAt,
      attribution: "Powered by Etherscan.io APIs",
      next_scope_requires_api_key: true,
    }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("NEXORA Etherscan chain catalog sync failed:", error);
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
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, { status: 500, headers: corsHeaders });
  }
});
