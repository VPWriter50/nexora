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
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 75);
}

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
}

const SEARCHES = [
  { topic: "ethereum", sector: "Blockchain infrastructure", sub: "Ethereum ecosystem" },
  { topic: "defi", sector: "Decentralized finance", sub: "DeFi protocols and tooling" },
  { topic: "zero-knowledge", sector: "Blockchain infrastructure", sub: "Zero-knowledge technology" },
  { topic: "layer-2", sector: "Blockchain infrastructure", sub: "Layer 2 networks" },
];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Only POST is supported." }, 405);
  if (!hasServiceRoleClaim(req)) return jsonResponse({ error: "Forbidden: scheduler service-role authorization required." }, 403);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return jsonResponse({ error: "Server configuration unavailable." }, 500);

  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let runId: string | null = null;
  let discovered = 0, processed = 0, failed = 0, evidenceCreated = 0, sourcesRefreshed = 0;
  const errors: string[] = [];

  try {
    const { data: provider, error: providerError } = await db.from("data_providers").select("id").eq("slug", "github").single();
    if (providerError || !provider) throw new Error("GitHub provider is not registered.");

    const { data: run, error: runError } = await db.from("ingestion_runs").insert({
      provider_id: provider.id, run_type: "github_project_discovery", status: "running",
      started_at: new Date().toISOString(),
      metadata: {
        provider: "GitHub REST API", searches: SEARCHES.map((x) => x.topic),
        minimum_stars: 75, pushed_since: "2025-12-03",
        policy: "Candidate discovery only; no automatic verification or investment claims.",
      },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion run: " + (runError?.message ?? "unknown"));
    runId = run.id;

    const candidates = new Map<string, any>();
    for (const search of SEARCHES) {
      const url = new URL("https://api.github.com/search/repositories");
      url.searchParams.set("q", "topic:" + search.topic + " stars:>=75 pushed:>=2025-12-03 fork:false");
      url.searchParams.set("sort", "updated");
      url.searchParams.set("order", "desc");
      url.searchParams.set("per_page", "20");
      const response = await fetch(url, {
        headers: { "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "NEXORA-Research-Intelligence/1.0" },
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        const message = "GitHub search " + search.topic + " returned HTTP " + response.status;
        if (response.status === 403 || response.status === 429) throw new Error(message + "; unauthenticated API rate limit reached.");
        errors.push(message); failed++; continue;
      }
      const payload = await response.json();
      if (!Array.isArray(payload.items)) { errors.push("GitHub search " + search.topic + " returned an unexpected payload."); failed++; continue; }
      for (const repo of payload.items) {
        if (!repo?.full_name || repo.fork || repo.archived || !repo.html_url) continue;
        const key = String(repo.full_name).toLowerCase();
        const prior = candidates.get(key);
        if (!prior || new Date(repo.pushed_at ?? 0) > new Date(prior.repo.pushed_at ?? 0)) candidates.set(key, { repo, search });
      }
    }

    const rows = [...candidates.values()];
    discovered = rows.length;
    const recordRows: any[] = [];

    for (const item of rows) {
      const repo = item.repo;
      const search = item.search;
      try {
        const fullName = String(repo.full_name);
        const pieces = fullName.split("/");
        const owner = pieces[0], repoName = pieces[1];
        if (!owner || !repoName) throw new Error("Malformed repository identifier.");
        const slug = ("gh-" + slugify(owner) + "-" + slugify(repoName)).slice(0, 95);
        const name = String(repo.name || repoName).slice(0, 180);
        const repoUrl = String(repo.html_url);
        const homepage = typeof repo.homepage === "string" && /^https?:\/\//i.test(repo.homepage) ? repo.homepage : null;
        const description = typeof repo.description === "string" ? repo.description.slice(0, 3000) : null;

        const { error: projectUpsertError } = await db.from("projects").upsert({
          name, slug, description, website_url: homepage, github_url: repoUrl,
          sector: search.sector, sub_sector: search.sub, project_stage: "undisclosed",
          status: "researching", confidence_level: "unverified", risk_level: "unassessed", is_featured: false,
        }, { onConflict: "slug", ignoreDuplicates: true });
        if (projectUpsertError) throw new Error("Project candidate write failed: " + projectUpsertError.message);

        const { data: project, error: projectLookupError } = await db.from("projects").select("id").eq("slug", slug).single();
        if (projectLookupError || !project) throw new Error("Could not resolve project candidate.");

        const retrievedAt = new Date().toISOString();
        const { data: source, error: sourceError } = await db.from("research_sources").upsert({
          source_name: "GitHub repository: " + fullName,
          source_type: "GitHub Repository API", source_url: repoUrl, publisher: fullName,
          retrieved_at: retrievedAt, reliability_level: "Medium",
        }, { onConflict: "source_url" }).select("id").single();
        if (sourceError || !source) throw new Error("Source registry write failed: " + (sourceError?.message ?? "unknown"));
        sourcesRefreshed++;

        const stars = Number(repo.stargazers_count ?? 0);
        const forks = Number(repo.forks_count ?? 0);
        const pushedAt = repo.pushed_at ? new Date(repo.pushed_at).toISOString() : "not supplied";
        const language = typeof repo.language === "string" ? repo.language : "not specified";
        const license = repo.license?.spdx_id ?? "not specified";
        const claim = "GitHub repository metadata reports " + stars + " stars and " + forks + " forks; primary language: " + language + "; latest reported push: " + pushedAt + "; license: " + license + ". This is platform metadata, not an independent assessment of project legitimacy, adoption, security, or investment merit.";

        const { data: existingEvidence, error: evidenceLookupError } = await db.from("evidence")
          .select("id").eq("project_id", project.id).eq("source_id", source.id).eq("claim", claim).maybeSingle();
        if (evidenceLookupError) throw new Error("Evidence lookup failed: " + evidenceLookupError.message);
        if (!existingEvidence) {
          const { error: evidenceError } = await db.from("evidence").insert({
            project_id: project.id, source_id: source.id, claim,
            evidence_type: "repository_metadata", verification_status: "unverified", confidence_score: null,
          });
          if (evidenceError) throw new Error("Evidence write failed: " + evidenceError.message);
          evidenceCreated++;
        }

        recordRows.push({
          run_id: runId, provider_id: provider.id, external_record_id: fullName,
          record_type: "github_repository_candidate", source_url: repoUrl,
          raw_payload: repo,
          normalized_payload: {
            full_name: fullName, slug, stars, forks, language, pushed_at: repo.pushed_at ?? null,
            topic: search.topic, candidate_only: true,
          },
          processing_status: "processed", processed_at: new Date().toISOString(),
        });
        processed++;
      } catch (error) {
        failed++;
        const message = fullNameError(repo) + ": " + (error instanceof Error ? error.message : "unknown error");
        errors.push(message);
        recordRows.push({
          run_id: runId, provider_id: provider.id, external_record_id: String(repo?.full_name ?? "unknown"),
          record_type: "github_repository_candidate", source_url: repo?.html_url ?? null,
          raw_payload: repo, processing_status: "failed", processing_notes: message.slice(0, 1500),
          processed_at: new Date().toISOString(),
        });
      }
    }

    for (let i = 0; i < recordRows.length; i += 50) {
      const { error } = await db.from("ingestion_records").insert(recordRows.slice(i, i + 50));
      if (error) { errors.push("Ingestion audit write failed: " + error.message); failed += Math.min(50, recordRows.length - i); }
    }

    const completedAt = new Date().toISOString();
    const finalStatus = failed > 0 ? (processed > 0 ? "completed_with_warnings" : "failed") : "completed";
    const { error: completionError } = await db.from("ingestion_runs").update({
      status: finalStatus, completed_at: completedAt, records_discovered: discovered,
      records_processed: processed, records_failed: failed,
      error_details: errors.length ? errors.slice(0, 20).join("\n").slice(0, 8000) : null,
      metadata: {
        provider: "GitHub REST API", searches: SEARCHES.map((x) => x.topic),
        minimum_stars: 75, pushed_since: "2025-12-03", candidates_discovered: discovered,
        projects_processed: processed, evidence_created: evidenceCreated,
        sources_refreshed: sourcesRefreshed, candidate_only: true,
      },
    }).eq("id", runId);
    if (completionError) throw new Error("Could not finalize ingestion run: " + completionError.message);

    return jsonResponse({
      success: failed === 0, provider: "GitHub", ingestion_run_id: runId,
      candidates_discovered: discovered, candidates_processed: processed,
      evidence_records_created: evidenceCreated, source_records_refreshed: sourcesRefreshed,
      failed, status: finalStatus, warnings: errors.slice(0, 10), completed_at: completedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown ingestion error";
    console.error("NEXORA GitHub discovery failed:", message);
    if (runId) await db.from("ingestion_runs").update({
      status: "failed", completed_at: new Date().toISOString(), records_discovered: discovered,
      records_processed: processed, records_failed: Math.max(failed, 1), error_details: message.slice(0, 8000),
    }).eq("id", runId);
    return jsonResponse({ success: false, error: message, ingestion_run_id: runId }, 500);
  }
});

function fullNameError(repo: any): string {
  return String(repo?.full_name ?? "unknown repository");
}
