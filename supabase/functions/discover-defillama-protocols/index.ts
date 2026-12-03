import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function hasServiceRoleClaim(req: Request): boolean {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const encoded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=");
    return JSON.parse(atob(padded)).role === "service_role";
  } catch { return false; }
}

function slugify(value: string): string {
  return value.toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Only POST is supported." }, 405);
  if (!hasServiceRoleClaim(req)) return jsonResponse({ error: "Forbidden: scheduler service-role authorization required." }, 403);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return jsonResponse({ error: "Server configuration unavailable." }, 500);

  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let runId: string | null = null;
  let discovered = 0, processed = 0, failed = 0, evidenceCreated = 0, snapshotsSaved = 0;
  try {
    const { data: provider, error: providerError } = await db.from("data_providers")
      .select("id").eq("slug", "defillama").single();
    if (providerError || !provider) throw new Error("DefiLlama provider is not registered.");

    const { data: run, error: runError } = await db.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "defillama_protocol_discovery",
      status: "running",
      started_at: new Date().toISOString(),
      metadata: {
        provider: "DefiLlama",
        endpoint: "https://api.llama.fi/protocols",
        selection: "Top 100 by provider-reported TVL; TVL > 0",
        policy: "Discovery candidates only; provider metrics are not independent verification.",
      },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion run: " + (runError?.message ?? "unknown"));
    runId = run.id;

    const response = await fetch("https://api.llama.fi/protocols", {
      headers: { "Accept": "application/json", "User-Agent": "NEXORA-Research-Intelligence/1.0" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("DefiLlama protocol API returned HTTP " + response.status);
    const payload = await response.json();
    if (!Array.isArray(payload)) throw new Error("Unexpected DefiLlama protocol response.");

    const protocols = payload
      .filter((p: any) => typeof p?.name === "string" && typeof p?.slug === "string" &&
        Number.isFinite(Number(p?.tvl)) && Number(p.tvl) > 0)
      .sort((a: any, b: any) => Number(b.tvl) - Number(a.tvl))
      .slice(0, 100);
    discovered = protocols.length;
    if (!protocols.length) throw new Error("DefiLlama returned no valid protocol candidates.");

    const { data: existingProjects, error: existingError } = await db.from("projects")
      .select("id,name,slug").limit(5000);
    if (existingError) throw new Error("Existing project lookup failed: " + existingError.message);

    const byName = new Map<string, string>();
    for (const p of existingProjects ?? []) {
      const key = normalizeName(String(p.name ?? ""));
      if (key && !byName.has(key)) byName.set(key, p.id);
    }

    const projectRows: any[] = [];
    const projectSlugByProtocol = new Map<string, string>();
    for (const p of protocols) {
      const slug = "dl-" + slugify(String(p.slug));
      projectSlugByProtocol.set(String(p.slug), slug);
      if (!byName.has(normalizeName(String(p.name)))) {
        const chains = Array.isArray(p.chains) ? p.chains.filter((x: any) => typeof x === "string") : [];
        const homepage = typeof p.url === "string" && /^https?:\/\//i.test(p.url) ? p.url : null;
        projectRows.push({
          name: String(p.name).slice(0, 180),
          slug,
          description: typeof p.description === "string" ? p.description.slice(0, 3000) : null,
          website_url: homepage,
          logo_url: typeof p.logo === "string" && /^https?:\/\//i.test(p.logo) ? p.logo : null,
          sector: typeof p.category === "string" ? p.category.slice(0, 120) : "DeFi",
          sub_sector: chains.slice(0, 8).join(", ").slice(0, 180) || null,
          project_stage: "undisclosed",
          status: "researching",
          confidence_level: "unverified",
          risk_level: "unassessed",
          is_featured: false,
        });
      }
    }

    if (projectRows.length) {
      const { error } = await db.from("projects").upsert(projectRows, { onConflict: "slug", ignoreDuplicates: true });
      if (error) throw new Error("Project candidate upsert failed: " + error.message);
    }

    const slugs = [...new Set([...projectSlugByProtocol.values()])];
    const { data: storedProjects, error: storedError } = await db.from("projects")
      .select("id,name,slug").in("slug", slugs);
    if (storedError) throw new Error("New project lookup failed: " + storedError.message);
    const idBySlug = new Map<string, string>();
    for (const p of storedProjects ?? []) idBySlug.set(p.slug, p.id);
    const idByName = new Map<string, string>();
    for (const p of existingProjects ?? []) idByName.set(normalizeName(String(p.name ?? "")), p.id);
    for (const p of storedProjects ?? []) idByName.set(normalizeName(String(p.name ?? "")), p.id);

    const observedAt = new Date().toISOString();
    const sourceRows = protocols.map((p: any) => ({
      source_name: "DefiLlama protocol profile: " + String(p.name),
      source_type: "DefiLlama Protocol API",
      source_url: "https://defillama.com/protocol/" + encodeURIComponent(String(p.slug)),
      publisher: "DefiLlama",
      retrieved_at: observedAt,
      reliability_level: "Medium",
    }));
    const { data: sources, error: sourceError } = await db.from("research_sources")
      .upsert(sourceRows, { onConflict: "source_url" }).select("id,source_url");
    if (sourceError) throw new Error("Source registry upsert failed: " + sourceError.message);
    const sourceByUrl = new Map<string, string>();
    for (const s of sources ?? []) sourceByUrl.set(s.source_url, s.id);
    if (sourceByUrl.size !== sourceRows.length) {
      const urls = sourceRows.map((s: any) => s.source_url);
      const { data: allSources, error } = await db.from("research_sources").select("id,source_url").in("source_url", urls);
      if (error) throw new Error("Source ID lookup failed: " + error.message);
      for (const s of allSources ?? []) sourceByUrl.set(s.source_url, s.id);
    }

    const evidenceRows: any[] = [];
    const metricRows: any[] = [];
    const auditRows: any[] = [];
    for (const p of protocols) {
      const slug = projectSlugByProtocol.get(String(p.slug))!;
      const projectId = idByName.get(normalizeName(String(p.name))) ?? idBySlug.get(slug);
      if (!projectId) { failed++; continue; }
      const sourceUrl = "https://defillama.com/protocol/" + encodeURIComponent(String(p.slug));
      const sourceId = sourceByUrl.get(sourceUrl);
      if (!sourceId) { failed++; continue; }

      const chains = Array.isArray(p.chains) ? p.chains.filter((x: any) => typeof x === "string") : [];
      const category = typeof p.category === "string" ? p.category : "Unclassified";
      const claim = "DefiLlama lists " + String(p.name) + " in the " + category +
        " category; listed chains: " + (chains.join(", ") || "not supplied") +
        ". This source record documents provider catalogue metadata only and does not independently verify the project or its reported metrics.";
      evidenceRows.push({
        project_id: projectId, source_id: sourceId, claim,
        evidence_type: "protocol_catalogue_metadata",
        verification_status: "unverified", confidence_score: null,
      });

      metricRows.push({
        project_id: projectId,
        provider_id: provider.id,
        metric_name: "total_value_locked",
        metric_value: Number(p.tvl),
        metric_unit: "USD",
        observed_at: observedAt,
        source_url: sourceUrl,
        metadata: {
          provider: "DefiLlama",
          category,
          chains,
          symbol: p.symbol ?? null,
          change_1d: p.change_1d ?? null,
          change_7d: p.change_7d ?? null,
          market_cap: p.mcap ?? null,
          methodology: p.methodology ?? null,
        },
      });

      auditRows.push({
        run_id: runId, provider_id: provider.id,
        external_record_id: String(p.slug),
        record_type: "defillama_protocol_candidate",
        source_url: sourceUrl,
        raw_payload: p,
        normalized_payload: {
          name: p.name, slug: p.slug, tvl_usd: Number(p.tvl),
          category, chains, candidate_only: true,
        },
        processing_status: "processed",
        processed_at: observedAt,
      });
      processed++;
    }

    const sourceIds = [...new Set(sourceByUrl.values())];
    const { data: oldEvidence, error: oldEvidenceError } = await db.from("evidence")
      .select("source_id,claim").in("source_id", sourceIds);
    if (oldEvidenceError) throw new Error("Evidence deduplication lookup failed: " + oldEvidenceError.message);
    const evidenceKeys = new Set((oldEvidence ?? []).map((e: any) => e.source_id + "|" + e.claim));
    const newEvidence = evidenceRows.filter((e) => !evidenceKeys.has(e.source_id + "|" + e.claim));
    for (let i = 0; i < newEvidence.length; i += 100) {
      const { error } = await db.from("evidence").insert(newEvidence.slice(i, i + 100));
      if (error) throw new Error("Evidence insert failed: " + error.message);
      evidenceCreated += Math.min(100, newEvidence.length - i);
    }

    for (let i = 0; i < metricRows.length; i += 100) {
      const { error } = await db.from("project_metrics_snapshots").insert(metricRows.slice(i, i + 100));
      if (error) throw new Error("TVL snapshot insert failed: " + error.message);
      snapshotsSaved += Math.min(100, metricRows.length - i);
    }

    for (let i = 0; i < auditRows.length; i += 50) {
      const { error } = await db.from("ingestion_records").insert(auditRows.slice(i, i + 50));
      if (error) throw new Error("Ingestion audit insert failed: " + error.message);
    }

    const completedAt = new Date().toISOString();
    const status = failed ? (processed ? "completed_with_warnings" : "failed") : "completed";
    const { error: finishError } = await db.from("ingestion_runs").update({
      status, completed_at: completedAt, records_discovered: discovered,
      records_processed: processed, records_failed: failed,
      metadata: {
        provider: "DefiLlama",
        endpoint: "https://api.llama.fi/protocols",
        selection: "Top 100 by provider-reported TVL; TVL > 0",
        candidate_only: true,
        projects_processed: processed,
        evidence_created: evidenceCreated,
        tvl_snapshots_saved: snapshotsSaved,
      },
    }).eq("id", runId);
    if (finishError) throw new Error("Could not finalize ingestion run: " + finishError.message);

    return jsonResponse({
      success: failed === 0, provider: "DefiLlama", ingestion_run_id: runId,
      candidates_discovered: discovered, candidates_processed: processed,
      evidence_created: evidenceCreated, tvl_snapshots_saved: snapshotsSaved,
      failed, status, completed_at: completedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown ingestion error";
    console.error("NEXORA DefiLlama discovery failed:", message);
    if (runId) await db.from("ingestion_runs").update({
      status: "failed", completed_at: new Date().toISOString(),
      records_discovered: discovered, records_processed: processed,
      records_failed: Math.max(failed, 1), error_details: message.slice(0, 8000),
    }).eq("id", runId);
    return jsonResponse({ success: false, error: message, ingestion_run_id: runId }, 500);
  }
});
