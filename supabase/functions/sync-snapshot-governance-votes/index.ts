import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function trusted(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try { const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parts[1].length / 4) * 4, "="); return JSON.parse(atob(payload)).role === "service_role"; }
  catch { return false; }
}
function numeric(value: unknown): number | null { if (value === null || value === undefined || value === "") return null; const n = Number(value); return Number.isFinite(n) ? n : null; }
function epochDate(value: unknown): string | null { const n = Number(value); return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : null; }
async function graph(query: string) {
  const response = await fetch("https://hub.snapshot.org/graphql", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(20000) });
  if (!response.ok) { const body = (await response.text()).slice(0, 800); throw new Error("Snapshot GraphQL HTTP " + response.status + (body ? ": " + body : "")); }
  const json = await response.json();
  if (json.errors?.length) throw new Error("Snapshot GraphQL: " + json.errors.map((e: any) => e.message).join("; ").slice(0, 1500));
  if (!json.data || !Array.isArray(json.data.votes)) throw new Error("Snapshot GraphQL response missing votes array");
  return json.data.votes as any[];
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers: corsHeaders });
  if (!trusted(req)) return Response.json({ error: "Forbidden" }, { status: 403, headers: corsHeaders });
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return Response.json({ error: "Server configuration missing" }, { status: 500, headers: corsHeaders });
  const db = createClient(url, key); let runId: string | null = null;
  try {
    const { data: provider, error: providerError } = await db.from("data_providers").select("id").eq("slug", "snapshot_governance").single();
    if (providerError || !provider) throw new Error("Snapshot provider registry entry missing");
    const { data: run, error: runError } = await db.from("ingestion_runs").insert({
      provider_id: provider.id, run_type: "snapshot_governance_votes_sync", status: "running", started_at: new Date().toISOString(),
      metadata: { provider: "Snapshot Hub GraphQL", endpoint: "https://hub.snapshot.org/graphql", batch_limit: 8, max_pages_per_proposal: 6, max_skip: 5000, page_size: 1000, adaptive_fallback_sizes: [500, 250, 125], rate_control: "one request per second", scope: "individual votes for tracked major DAO proposals" },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion run: " + runError?.message);
    runId = run.id;
    const now = new Date().toISOString(), staleCutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    await db.from("snapshot_governance_vote_sync_queue").update({ status: "retry", next_attempt_at: now, last_error: "Recovered stale running task after interrupted sync.", updated_at: now }).eq("status", "running").lt("last_attempt_at", staleCutoff);
    const { data: tasks, error: queueError } = await db.from("snapshot_governance_vote_sync_queue")
      .select("proposal_id,space_id,proposal_title,proposal_state,expected_vote_count,attempt_count,next_skip")
      .in("status", ["queued", "retry", "completed"]).lte("next_attempt_at", now)
      .or("status.neq.completed,and(status.eq.completed,truncated.eq.false),proposal_state.eq.active")
      .order("attempt_count", { ascending: false })
      .order("last_attempt_at", { ascending: true, nullsFirst: true })
      .order("proposal_state", { ascending: true })
      .order("expected_vote_count", { ascending: false }).limit(8);
    if (queueError) throw new Error("Queue read failed: " + queueError.message);
    let discovered = 0, upserted = 0, pagesFetched = 0, failed = 0, truncatedProposals = 0, rateLimited = false, requestCount = 0;
    const outcomes: any[] = [];
    for (let taskIndex = 0; taskIndex < (tasks ?? []).length; taskIndex++) {
      const task = tasks![taskIndex], started = new Date().toISOString();
      const taskStartSkip = task.proposal_state === "active" ? 0 : Math.min(Number(task.next_skip ?? 0), 5000);
      await db.from("snapshot_governance_vote_sync_queue").update({ status: "running", attempt_count: task.attempt_count + 1, last_attempt_at: started, updated_at: started, last_error: null }).eq("proposal_id", task.proposal_id);
      let taskDiscovered = 0, taskUpserted = 0, taskPages = 0, taskTruncated = false;
      try {
        let pageSize = 1000;
        let reachedMaxSkip = false;
        for (let page = 0; page < 6; page++) {
          const pageSkip = taskStartSkip + taskDiscovered;
          let votes: any[] | null = null;
          for (let attempt = 0; attempt < 4; attempt++) {
            if (requestCount > 0) await wait(1000);
            const skip = pageSkip;
            if (pageSkip === 5000) reachedMaxSkip = true;
            const query = 'query { votes(first:' + pageSize + ', skip:' + skip + ', where:{proposal:' + JSON.stringify(task.proposal_id) + '}, orderBy:"created", orderDirection:desc) { id voter vp vp_by_strategy vp_state created proposal { id } choice space { id } } }';
            requestCount++;
            try {
              votes = await graph(query);
              break;
            } catch (error) {
              const message = error instanceof Error ? error.message : "Unknown error";
              if (message.includes("HTTP 500") && pageSize > 125 && attempt < 3) {
                pageSize = Math.max(125, Math.floor(pageSize / 2));
                continue;
              }
              throw error;
            }
          }
          if (!votes) throw new Error("Snapshot vote page could not be fetched after adaptive retries.");
          taskPages++; pagesFetched++; taskDiscovered += votes.length; discovered += votes.length;
          const observed = new Date().toISOString();
          const rows = votes.filter((v: any) => v && typeof v.id === "string" && v.id.length > 0).map((v: any) => ({
            vote_id: v.id, proposal_id: typeof v.proposal?.id === "string" ? v.proposal.id : task.proposal_id,
            space_id: typeof v.space?.id === "string" ? v.space.id : task.space_id, voter: typeof v.voter === "string" ? v.voter : null,
            voting_power: numeric(v.vp), voting_power_by_strategy: Array.isArray(v.vp_by_strategy) ? v.vp_by_strategy : null,
            voting_power_state: typeof v.vp_state === "string" ? v.vp_state : null, source_created_at: epochDate(v.created),
            choice: v.choice === undefined ? null : v.choice, raw_payload: v, source_url: "https://hub.snapshot.org/graphql", first_seen_at: observed, last_seen_at: observed,
          }));
          for (let offset = 0; offset < rows.length; offset += 200) {
            const chunk = rows.slice(offset, offset + 200);
            const { error: upsertError } = await db.from("snapshot_governance_vote_snapshots").upsert(chunk, { onConflict: "vote_id", ignoreDuplicates: true });
            if (upsertError) throw new Error("Vote upsert failed: " + upsertError.message);
            const ids = chunk.map((row: any) => row.vote_id);
            const { error: touchError } = await db.from("snapshot_governance_vote_snapshots").update({ last_seen_at: observed }).in("vote_id", ids);
            if (touchError) throw new Error("Vote last-seen update failed: " + touchError.message);
            taskUpserted += chunk.length; upserted += chunk.length;
          }
          if (pageSkip === 5000) {
            if (Number(task.expected_vote_count ?? 0) > taskStartSkip + taskDiscovered) taskTruncated = true;
            break;
          }
          if (votes.length < pageSize) break;
          if (page === 5) taskTruncated = true;
        }
        if (task.proposal_state !== "active" && reachedMaxSkip && Number(task.expected_vote_count ?? 0) > taskStartSkip + taskDiscovered) taskTruncated = true;
        if (taskTruncated) truncatedProposals++;
        const completed = new Date().toISOString();
        await db.from("snapshot_governance_vote_sync_queue").update({
          status: "completed", completed_at: completed, next_attempt_at: new Date(Date.now() + (task.proposal_state === "active" ? 24 : taskTruncated ? 3650 * 24 : 30 * 24) * 60 * 60 * 1000).toISOString(),
          next_skip: task.proposal_state === "active" ? 0 : taskTruncated ? 5000 : taskStartSkip + taskDiscovered,
          records_discovered: taskDiscovered, records_upserted: taskUpserted, pages_fetched: taskPages, truncated: taskTruncated, last_error: taskTruncated ? "Partial coverage: Snapshot Hub rejects skip > 5000; at most 6,000 newest votes can be retrieved through this endpoint." : null, updated_at: completed,
        }).eq("proposal_id", task.proposal_id);
        outcomes.push({ proposal_id: task.proposal_id, votes_seen: taskDiscovered, pages: taskPages, truncated: taskTruncated, status: "completed" });
      } catch (error) {
        failed++; const message = error instanceof Error ? error.message : "Unknown error", limited = message.includes("HTTP 429");
        if (limited) rateLimited = true;
        await db.from("snapshot_governance_vote_sync_queue").update({
          status: "retry", completed_at: null, next_attempt_at: new Date(Date.now() + (limited ? 24 : 6) * 60 * 60 * 1000).toISOString(),
          next_skip: task.proposal_state === "active" ? 0 : taskStartSkip + taskDiscovered,
          records_discovered: taskDiscovered, records_upserted: taskUpserted, pages_fetched: taskPages, truncated: taskTruncated, last_error: message.slice(0, 1000), updated_at: new Date().toISOString(),
        }).eq("proposal_id", task.proposal_id);
        outcomes.push({ proposal_id: task.proposal_id, status: "retry", error: message });
        if (limited) break;
      }
    }
    const completed = new Date().toISOString(), status = failed > 0 ? "completed_with_warnings" : "completed";
    const { error: updateError } = await db.from("ingestion_runs").update({
      status, completed_at: completed, records_discovered: discovered, records_processed: upserted, records_failed: failed,
      error_details: failed ? outcomes.filter((x) => x.error).map((x) => x.error).join("; ").slice(0, 4000) : null,
      metadata: { batch_tasks: tasks?.length ?? 0, pages_fetched: pagesFetched, requests: requestCount, votes_seen: discovered, vote_rows_touched: upserted, failed_tasks: failed, truncated_proposals: truncatedProposals, rate_limited: rateLimited, max_pages_per_proposal: 6, max_skip: 5000, pagination_strategy: "closed proposals use sequential offsets through skip 5000; tasks exceeding the API ceiling are marked truncated and not pointlessly retried; page size falls back from 1000 to 500, 250, or 125 on HTTP 500; active proposals refresh from newest votes", outcomes },
    }).eq("id", runId);
    if (updateError) throw new Error("Could not complete ingestion log: " + updateError.message);
    return Response.json({ success: failed === 0, status, batch_tasks: tasks?.length ?? 0, pages_fetched: pagesFetched, requests: requestCount, votes_seen: discovered, vote_rows_touched: upserted, failed_tasks: failed, truncated_proposals: truncatedProposals, rate_limited: rateLimited, ingestion_run_id: runId, synchronized_at: completed }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (runId) await db.from("ingestion_runs").update({ status: "failed", completed_at: new Date().toISOString(), records_failed: 1, error_details: message.slice(0, 4000) }).eq("id", runId);
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, { status: 500, headers: corsHeaders });
  }
});
