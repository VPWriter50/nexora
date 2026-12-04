import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function isServiceRole(req: Request) {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : auth.trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = parts[1].replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    return JSON.parse(atob(payload)).role === "service_role";
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers });
  if (!isServiceRole(req)) return Response.json({ error: "Forbidden" }, { status: 403, headers });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return Response.json({ error: "Server configuration missing" }, { status: 500, headers });

  const db = createClient(supabaseUrl, serviceKey);
  let runId: string | null = null;
  let lockToken: string | null = null;

  try {
    const now = new Date();
    const nowIso = now.toISOString();
    const candidate = crypto.randomUUID();
    const { data: lock, error: lockError } = await db.from("cosmos_chain_registry_worker_lock")
      .update({ lock_owner: candidate, locked_until: new Date(Date.now() + 15 * 60_000).toISOString(), updated_at: nowIso })
      .eq("id", 1).or("locked_until.is.null,locked_until.lt." + nowIso).select("id").maybeSingle();
    if (lockError) throw new Error("Worker lock failed: " + lockError.message);
    if (!lock) return Response.json({ success: true, skipped: "worker_already_running" }, { status: 202, headers });
    lockToken = candidate;

    const { data: provider, error: providerError } = await db.from("data_providers").select("id")
      .eq("slug", "cosmos_chain_registry").single();
    if (providerError || !provider) throw new Error("Cosmos Chain Registry provider is not registered");

    const { data: run, error: runError } = await db.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "cosmos_chain_registry_sync",
      status: "running",
      started_at: new Date().toISOString(),
      metadata: { repository: "cosmos/chain-registry", license: "CC-BY-4.0", usage_status: "internal_review_only" },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion run: " + runError?.message);
    runId = run.id;

    const treeResponse = await fetch("https://api.github.com/repos/cosmos/chain-registry/git/trees/master?recursive=1", {
      headers: { "accept": "application/vnd.github+json", "user-agent": "NEXORA-Cosmos-Registry/1.0" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!treeResponse.ok) throw new Error("Registry tree request failed: HTTP " + treeResponse.status);
    const tree = await treeResponse.json();
    if (!Array.isArray(tree.tree) || tree.truncated) throw new Error("Incomplete or invalid registry tree; refusing partial catalogue");

    const files = tree.tree.filter((item: any) =>
      item.type === "blob" &&
      typeof item.path === "string" &&
      /^(?:_non-cosmos\/|testnets\/)?[a-z0-9][a-z0-9_-]*\/chain\.json$/i.test(item.path)
    );
    const queueRows = files.map((item: any) => ({ registry_path: item.path, status: "queued" }));
    for (let i = 0; i < queueRows.length; i += 500) {
      const { error } = await db.from("cosmos_chain_registry_sync_queue")
        .upsert(queueRows.slice(i, i + 500), { onConflict: "registry_path", ignoreDuplicates: true });
      if (error) throw new Error("Queue seed failed: " + error.message);
    }

    const { data: tasks, error: taskError } = await db.from("cosmos_chain_registry_sync_queue")
      .select("id,registry_path,attempts")
      .in("status", ["queued", "retry"])
      .order("registry_path", { ascending: true })
      .limit(50);
    if (taskError) throw new Error("Queue read failed: " + taskError.message);

    let processed = 0;
    let failed = 0;
    const failures: string[] = [];

    for (let offset = 0; offset < (tasks ?? []).length; offset += 5) {
      await Promise.all((tasks ?? []).slice(offset, offset + 5).map(async (task: any) => {
      try {
        const rawUrl = "https://raw.githubusercontent.com/cosmos/chain-registry/master/" + task.registry_path;
        const chainResponse = await fetch(rawUrl, { signal: AbortSignal.timeout(15_000) });
        if (!chainResponse.ok) throw new Error("chain.json HTTP " + chainResponse.status);
        const chain = await chainResponse.json();
        if (!chain || typeof chain.chain_name !== "string" || typeof chain.status !== "string") {
          throw new Error("Chain record failed minimum schema validation");
        }

        const directory = task.registry_path.slice(0, task.registry_path.lastIndexOf("/"));
        let assetlist: any = null;
        const assetResponse = await fetch("https://raw.githubusercontent.com/cosmos/chain-registry/master/" + directory + "/assetlist.json", {
          signal: AbortSignal.timeout(12_000),
        });
        if (assetResponse.ok) {
          try { assetlist = await assetResponse.json(); } catch { assetlist = null; }
        }

        const feeDenom = chain.fees?.fee_tokens?.[0]?.denom ?? chain.staking?.staking_tokens?.[0]?.denom ?? null;
        const row = {
          provider_id: provider.id,
          registry_path: task.registry_path,
          chain_name: chain.chain_name,
          pretty_name: chain.pretty_name ?? null,
          chain_type: chain.chain_type ?? null,
          chain_id: chain.chain_id == null ? null : String(chain.chain_id),
          chain_status: chain.status,
          network_type: chain.network_type ?? (task.registry_path.startsWith("testnets/") ? "testnet" : null),
          website_url: chain.website ?? null,
          bech32_prefix: chain.bech32_prefix ?? null,
          native_denom: feeDenom,
          apis: chain.apis ?? {},
          explorers: Array.isArray(chain.explorers) ? chain.explorers : [],
          assetlist,
          raw_payload: chain,
          source_revision: typeof tree.sha === "string" ? tree.sha : null,
          observed_at: new Date().toISOString(),
        };
        const { error: insertError } = await db.from("cosmos_chain_registry_snapshots").insert(row);
        if (insertError) throw new Error("Snapshot insert failed: " + insertError.message);

        const { error: updateError } = await db.from("cosmos_chain_registry_sync_queue")
          .update({ status: "completed", attempts: task.attempts + 1, last_error: null, last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq("id", task.id);
        if (updateError) throw new Error("Queue completion update failed: " + updateError.message);
        processed++;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        failures.push(task.registry_path + ": " + message);
        failed++;
        await db.from("cosmos_chain_registry_sync_queue").update({
          status: task.attempts >= 2 ? "skipped" : "retry",
          attempts: task.attempts + 1,
          last_error: message.slice(0, 1000),
          updated_at: new Date().toISOString(),
        }).eq("id", task.id);
      }
      }));
    }

    const finishedAt = new Date().toISOString();
    await db.from("ingestion_runs").update({
      status: failed ? "completed_with_warnings" : "completed",
      completed_at: finishedAt,
      records_discovered: files.length,
      records_processed: processed,
      records_failed: failed,
      error_details: failures.length ? failures.join("; ").slice(0, 4000) : null,
      metadata: {
        repository: "cosmos/chain-registry",
        license: "CC-BY-4.0",
        catalogue_files: files.length,
        processed,
        failed,
        batch_limit: 50,
        usage_status: "internal_review_only",
        failures,
      },
    }).eq("id", runId);

    return Response.json({ success: failed === 0, catalogue_files: files.length, processed, failed, failures, ingestion_run_id: runId }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (runId) await db.from("ingestion_runs").update({
      status: "failed", completed_at: new Date().toISOString(), records_failed: 1, error_details: message.slice(0, 4000),
    }).eq("id", runId);
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, { status: 500, headers });
  } finally {
    if (lockToken) await db.from("cosmos_chain_registry_worker_lock")
      .update({ lock_owner: null, locked_until: null, updated_at: new Date().toISOString() })
      .eq("id", 1).eq("lock_owner", lockToken);
  }
});