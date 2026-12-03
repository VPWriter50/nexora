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

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : [];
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
      .from("data_providers").select("id").eq("slug", "l2beat").single();
    if (providerError || !provider) throw new Error("ETHBEAT provider is not registered.");

    const startedAt = new Date().toISOString();
    const { data: run, error: runError } = await supabase.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "ethbeat_layer2_projects_sync",
      status: "running",
      started_at: startedAt,
      metadata: {
        provider: "ETHBEAT (formerly L2BEAT)",
        endpoint: "https://api.ethbeat.org/v1/projects",
        storage: "public.layer2_project_snapshots",
        attribution: "ETHBEAT",
      },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion log: " + runError?.message);
    runId = run.id;

    const response = await fetch("https://api.ethbeat.org/v1/projects", {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      const body = (await response.text()).slice(0, 500);
      throw new Error("ETHBEAT API returned HTTP " + response.status + (body ? ": " + body : ""));
    }
    const payload = await response.json();
    if (!Array.isArray(payload)) throw new Error("Unexpected ETHBEAT /v1/projects response: expected an array.");
    discovered = payload.length;
    if (!discovered) throw new Error("ETHBEAT returned an empty project list; refusing to treat it as a successful sync.");

    const observedAt = new Date().toISOString();
    const valid = payload.filter((p: any) =>
      p && typeof p.id === "string" && p.id.length > 0 &&
      typeof p.slug === "string" && p.slug.length > 0 &&
      typeof p.name === "string" && p.name.length > 0
    );

    const rows = valid.map((p: any) => ({
      provider_project_id: p.id,
      project_slug: p.slug,
      project_name: p.name,
      short_name: typeof p.shortName === "string" ? p.shortName : null,
      chain_id: p.chainId == null ? null : String(p.chainId),
      layer: typeof p.layer === "string" ? p.layer : null,
      project_type: typeof p.type === "string" ? p.type : null,
      is_archived: typeof p.isArchived === "boolean" ? p.isArchived : null,
      host_chain: typeof p.hostChain === "string" ? p.hostChain : null,
      stacks: Array.isArray(p.stacks) ? p.stacks : [],
      ecosystem: typeof p.ecosystem === "string" ? p.ecosystem : null,
      gas_tokens: Array.isArray(p.gasTokens) ? p.gasTokens : [],
      stage: typeof p.stage === "string" ? p.stage : null,
      purposes: Array.isArray(p.purposes) ? p.purposes : [],
      badges: Array.isArray(p.badges) ? p.badges : [],
      is_under_review: typeof p.isUnderReview === "boolean" ? p.isUnderReview : null,
      risks: Array.isArray(p.risks) ? p.risks : [],
      tvs_total_usd: finiteNumber(p.tvs?.breakdown?.total),
      tvs_breakdown: p.tvs?.breakdown && typeof p.tvs.breakdown === "object" ? p.tvs.breakdown : {},
      tvs_change_7d: finiteNumber(p.tvs?.change7d),
      associated_tokens: Array.isArray(p.associatedTokens) ? p.associatedTokens : [],
      source_updated_at: finiteNumber(p.tvs?.timestamp) ? new Date(Number(p.tvs.timestamp) * 1000).toISOString() : null,
      source_url: "https://api.ethbeat.org/v1/projects",
      raw_payload: p,
      observed_at: observedAt,
    }));

    if (!rows.length) throw new Error("ETHBEAT response contained no structurally valid project records.");

    const { error: upsertError } = await supabase.from("layer2_project_snapshots")
      .upsert(rows, { onConflict: "project_slug,observed_at" });
    if (upsertError) throw new Error("Layer 2 project snapshot upsert failed: " + upsertError.message);
    processed = rows.length;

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
      error_details: invalidCount ? invalidCount + " malformed project records skipped." : null,
      metadata: {
        provider: "ETHBEAT (formerly L2BEAT)",
        endpoint: "https://api.ethbeat.org/v1/projects",
        snapshot_table: "layer2_project_snapshots",
        summary_view: "v_ethbeat_latest_layer2_summary",
        attribution: "ETHBEAT",
      },
    }).eq("id", runId);
    if (completionError) throw new Error("Ingestion run completion failed: " + completionError.message);

    return Response.json({
      success: invalidCount === 0,
      status: finalStatus,
      provider: "ETHBEAT",
      records_discovered: discovered,
      project_snapshots_saved: processed,
      malformed_records_skipped: invalidCount,
      summary_view: "v_ethbeat_latest_layer2_summary",
      ingestion_run_id: runId,
      synchronized_at: completedAt,
      attribution: "ETHBEAT",
    }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("NEXORA ETHBEAT sync failed:", error);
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
