
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function hasServiceRoleClaim(req: Request): boolean {
  // Supabase verifies the JWT signature at the Edge gateway (verify_jwt=true).
  // This additional claim check prevents ordinary authenticated users from
  // invoking a privileged ingestion function that writes with service_role.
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return Response.json(
      { error: "Only POST requests are supported." },
      { status: 405, headers: corsHeaders }
    );
  }

  if (!hasServiceRoleClaim(req)) {
    return Response.json(
      { error: "Forbidden: ingestion requires a service-role scheduler token." },
      { status: 403, headers: corsHeaders }
    );
  }

  // The live Supabase Database type is not generated in this branch yet.
  type SupabaseAdmin = any;
  let supabase: SupabaseAdmin | null = null;
  let ingestionRunId: string | null = null;
  let recordsDiscovered = 0;
  let recordsProcessed = 0;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceKey) {
      throw new Error("Supabase server configuration is missing.");
    }

    supabase = createClient(supabaseUrl, serviceKey) as SupabaseAdmin;

    // 1. Find the registered data provider
    const { data: provider, error: providerError } =
      await supabase
        .from("data_providers")
        .select("id")
        .eq("slug", "defillama")
        .single();

    if (providerError || !provider) {
      throw new Error("DefiLlama provider is not registered.");
    }

    // 2. Create an ingestion log
    const startedAt = new Date().toISOString();

    const { data: run, error: runError } =
      await supabase
        .from("ingestion_runs")
        .insert({
          provider_id: provider.id,
          run_type: "ecosystem_sync",
          status: "running",
          started_at: startedAt,
          records_discovered: 0,
          records_processed: 0,
          records_failed: 0,
          metadata: {
            provider: "DefiLlama",
            endpoint: "/v2/chains",
          },
        })
        .select("id")
        .single();

    if (runError || !run) {
      throw new Error(
        `Could not create ingestion log: ${runError?.message}`
      );
    }

    ingestionRunId = run.id;

    // 3. Retrieve blockchain data
    const response = await fetch(
      "https://api.llama.fi/v2/chains"
    );

    if (!response.ok) {
      throw new Error(
        `DefiLlama API returned HTTP ${response.status}`
      );
    }

    const chains = await response.json();

    if (!Array.isArray(chains)) {
      throw new Error("Unexpected DefiLlama API response.");
    }

    recordsDiscovered = chains.length;

    // 4. Prepare ecosystem records
    const validChains = chains.filter(
      (chain: any) =>
        typeof chain.name === "string" &&
        chain.name.trim().length > 0
    );

    const ecosystemRows = validChains.map((chain: any) => ({
      name: chain.name.trim(),
      chain_id:
        chain.chainId == null ? null : String(chain.chainId),
      gecko_id: chain.gecko_id ?? null,
      token_symbol: chain.tokenSymbol ?? null,
      category: "Blockchain ecosystem",
    }));

    // 5. Save ecosystems
    const { data: savedEcosystems, error: ecosystemError } =
      await supabase
        .from("ecosystems")
        .upsert(ecosystemRows, { onConflict: "name" })
        .select("id, name");

    if (ecosystemError) {
      throw new Error(
        `Ecosystem storage failed: ${ecosystemError.message}`
      );
    }

    const ecosystemIds = new Map(
      (savedEcosystems ?? []).map((item: any) => [
        item.name,
        item.id,
      ])
    );

    // 6. Prepare TVL snapshots
    const observedAt = new Date().toISOString();

    const metricRows = validChains
      .filter(
        (chain: any) =>
          chain.tvl != null &&
          Number.isFinite(Number(chain.tvl)) &&
          ecosystemIds.has(chain.name.trim())
      )
      .map((chain: any) => ({
        ecosystem_id: ecosystemIds.get(chain.name.trim()),
        provider_id: provider.id,
        metric_name: "total_value_locked",
        metric_value: Number(chain.tvl),
        metric_unit: "USD",
        observed_at: observedAt,
        raw_payload: chain,
      }));

    // 7. Save historical metrics
    const { error: metricsError } = await supabase
      .from("ecosystem_metrics_snapshots")
      .insert(metricRows);

    if (metricsError) {
      throw new Error(
        `Metrics storage failed: ${metricsError.message}`
      );
    }

    recordsProcessed = ecosystemRows.length;

    // 8. Complete the ingestion log
    const completedAt = new Date().toISOString();

    const { error: completionError } = await supabase
      .from("ingestion_runs")
      .update({
        status: "completed",
        completed_at: completedAt,
        records_discovered: recordsDiscovered,
        records_processed: recordsProcessed,
        records_failed: recordsDiscovered - recordsProcessed,
      })
      .eq("id", ingestionRunId);

    if (completionError) {
      throw new Error(
        `Ingestion log update failed: ${completionError.message}`
      );
    }

    // 9. Return report
    return Response.json(
      {
        success: true,
        provider: "DefiLlama",
        records_received: recordsDiscovered,
        ecosystems_saved: recordsProcessed,
        metrics_saved: metricRows.length,
        ingestion_run_id: ingestionRunId,
        synchronized_at: completedAt,
        message: "NEXORA synchronization and ingestion logging completed.",
      },
      { headers: corsHeaders }
    );

  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    console.error("NEXORA synchronization error:", error);

    // Record failed synchronization
    if (supabase && ingestionRunId) {
      await supabase
        .from("ingestion_runs")
        .update({
          status: "failed",
          completed_at: new Date().toISOString(),
          records_discovered: recordsDiscovered,
          records_processed: recordsProcessed,
          records_failed: Math.max(
            recordsDiscovered - recordsProcessed,
            1
          ),
          error_details: errorMessage,
        })
        .eq("id", ingestionRunId);
    }

    return Response.json(
      {
        success: false,
        error: errorMessage,
        ingestion_run_id: ingestionRunId,
      },
      { status: 500, headers: corsHeaders }
    );
  }
});
