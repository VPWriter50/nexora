import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function trusted(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/")
      .padEnd(Math.ceil(parts[1].length / 4) * 4, "=");
    return JSON.parse(atob(payload)).role === "service_role";
  } catch {
    return false;
  }
}
function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
function epoch(value: string): number {
  return Math.floor(new Date(value).getTime() / 1000);
}
async function fetchVotes(query: string) {
  const response = await fetch("https://hub.snapshot.org/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const body = (await response.text()).slice(0, 800);
    throw new Error("Snapshot GraphQL HTTP " + response.status + (body ? ": " + body : ""));
  }
  const json = await response.json();
  if (json.errors?.length) {
    throw new Error("Snapshot GraphQL: " + json.errors.map((e: any) => e.message).join("; ").slice(0, 1500));
  }
  if (!json.data || !Array.isArray(json.data.votes)) {
    throw new Error("Snapshot GraphQL response missing votes array");
  }
  return json.data.votes as any[];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "POST required" }, { status: 405, headers: corsHeaders });
  if (!trusted(req)) return Response.json({ error: "Forbidden" }, { status: 403, headers: corsHeaders });

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return Response.json({ error: "Server configuration missing" }, { status: 500, headers: corsHeaders });

  const db = createClient(url, key);
  let runId: string | null = null;
  try {
    const { data: provider, error: providerError } = await db
      .from("data_providers").select("id").eq("slug", "snapshot_governance").single();
    if (providerError || !provider) throw new Error("Snapshot provider registry entry missing");

    const { data: run, error: runError } = await db.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "snapshot_governance_vote_windows_sync",
      status: "running",
      started_at: new Date().toISOString(),
      metadata: {
        provider: "Snapshot Hub GraphQL",
        endpoint: "https://hub.snapshot.org/graphql",
        pagination: "created_gte/created_lt time windows with per-window skip checkpoints",
        base_window_hours: 6,
        max_skip: 5000,
        page_size: 1000,
        adaptive_fallback_sizes: [500, 250, 125],
        max_pages_per_window: 10,
        subdivision_factor: 6,
        max_window_depth: 4,
        rate_control: "one request per second",
      },
    }).select("id").single();
    if (runError || !run) throw new Error("Could not create ingestion run: " + runError?.message);
    runId = run.id;

    const now = new Date().toISOString();
    const staleCutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    await db.from("snapshot_governance_vote_window_sync_queue")
      .update({
        status: "retry",
        next_attempt_at: now,
        last_error: "Recovered stale running time-window task after interrupted sync.",
        updated_at: now,
      })
      .eq("status", "running")
      .lt("last_attempt_at", staleCutoff);

    const { data: tasks, error: queueError } = await db
      .from("snapshot_governance_vote_window_sync_queue")
      .select("id,proposal_id,space_id,proposal_title,expected_vote_count,window_start_at,window_end_at,window_depth,attempt_count")
      .in("status", ["queued", "retry"])
      .lte("next_attempt_at", now)
      .order("expected_vote_count", { ascending: false, nullsFirst: false })
      .order("window_start_at", { ascending: true })
      .order("attempt_count", { ascending: true })
      .limit(2);
    if (queueError) throw new Error("Time-window queue read failed: " + queueError.message);

    let discovered = 0;
    let touched = 0;
    let pagesFetched = 0;
    let requests = 0;
    let failed = 0;
    let splitWindows = 0;
    let truncatedWindows = 0;
    let rateLimited = false;
    const outcomes: any[] = [];

    for (let taskIndex = 0; taskIndex < (tasks ?? []).length; taskIndex++) {
      const task = tasks![taskIndex];
      const started = new Date().toISOString();
      await db.from("snapshot_governance_vote_window_sync_queue").update({
        status: "running",
        attempt_count: task.attempt_count + 1,
        last_attempt_at: started,
        completed_at: null,
        last_error: null,
        updated_at: started,
      }).eq("id", task.id);

      let taskDiscovered = 0;
      let taskTouched = 0;
      let taskPages = 0;
      let pageSize = 1000;
      let exhausted = false;
      let saturated = false;

      try {
        const startEpoch = epoch(task.window_start_at);
        const endEpoch = epoch(task.window_end_at);
        if (!Number.isFinite(startEpoch) || !Number.isFinite(endEpoch) || endEpoch <= startEpoch) {
          throw new Error("Invalid time-window bounds");
        }

        for (let page = 0; page < 10; page++) {
          const pageSkip = taskDiscovered;
          if (pageSkip > 5000) {
            saturated = true;
            break;
          }
          if (requests > 0) await wait(1000);

          let query = 'query { votes(first:' + pageSize + ', skip:' + pageSkip +
            ', where:{proposal:' + JSON.stringify(task.proposal_id) +
            ',created_gte:' + startEpoch + ',created_lt:' + endEpoch +
            '}, orderBy:"created", orderDirection:asc) { id voter vp vp_by_strategy vp_state created proposal { id } choice space { id } } }';

          let votes: any[] | null = null;
          for (let attempt = 0; attempt < 4; attempt++) {
            requests++;
            try {
              votes = await fetchVotes(query);
              break;
            } catch (error) {
              const message = error instanceof Error ? error.message : "Unknown error";
              if (message.includes("HTTP 500") && pageSize > 125 && attempt < 3) {
                pageSize = Math.max(125, Math.floor(pageSize / 2));
                query = 'query { votes(first:' + pageSize + ', skip:' + pageSkip +
                  ', where:{proposal:' + JSON.stringify(task.proposal_id) +
                  ',created_gte:' + startEpoch + ',created_lt:' + endEpoch +
                  '}, orderBy:"created", orderDirection:asc) { id voter vp vp_by_strategy vp_state created proposal { id } choice space { id } } }';
                continue;
              }
              throw error;
            }
          }
          if (!votes) throw new Error("Could not fetch Snapshot vote time-window page");
          taskPages++;
          pagesFetched++;
          taskDiscovered += votes.length;
          discovered += votes.length;

          const observed = new Date().toISOString();
          const rows = votes
            .filter((v: any) => v && typeof v.id === "string" && v.id.length > 0)
            .map((v: any) => ({
              vote_id: v.id,
              proposal_id: typeof v.proposal?.id === "string" ? v.proposal.id : task.proposal_id,
              space_id: typeof v.space?.id === "string" ? v.space.id : task.space_id,
              voter: typeof v.voter === "string" ? v.voter : null,
              voting_power: numeric(v.vp),
              voting_power_by_strategy: Array.isArray(v.vp_by_strategy) ? v.vp_by_strategy : null,
              voting_power_state: typeof v.vp_state === "string" ? v.vp_state : null,
              source_created_at: Number.isFinite(Number(v.created)) && Number(v.created) > 0
                ? new Date(Number(v.created) * 1000).toISOString() : null,
              choice: v.choice === undefined ? null : v.choice,
              raw_payload: v,
              source_url: "https://hub.snapshot.org/graphql",
              first_seen_at: observed,
              last_seen_at: observed,
            }));

          // Historical recovery is append-only: ignore duplicate vote IDs and avoid
          // a second UPDATE round-trip for every inserted chunk.
          for (let offset = 0; offset < rows.length; offset += 500) {
            const chunk = rows.slice(offset, offset + 500);
            if (!chunk.length) continue;
            const { error: upsertError } = await db.from("snapshot_governance_vote_snapshots")
              .upsert(chunk, { onConflict: "vote_id", ignoreDuplicates: true });
            if (upsertError) throw new Error("Vote upsert failed: " + upsertError.message);
            taskTouched += chunk.length;
            touched += chunk.length;
          }

          const heartbeat = new Date().toISOString();
          const { error: heartbeatError } = await db.from("snapshot_governance_vote_window_sync_queue").update({
            records_discovered: taskDiscovered,
            records_upserted: taskTouched,
            pages_fetched: taskPages,
            last_attempt_at: heartbeat,
            updated_at: heartbeat,
          }).eq("id", task.id);
          if (heartbeatError) throw new Error("Could not checkpoint Snapshot vote window progress: " + heartbeatError.message);

          if (votes.length < pageSize) {
            exhausted = true;
            break;
          }
          if (pageSkip === 5000) {
            saturated = true;
            break;
          }
        }

        if (!exhausted && !saturated) saturated = true;

        if (saturated) {
          if (task.window_depth >= 4) {
            truncatedWindows++;
            const finished = new Date().toISOString();
            await db.from("snapshot_governance_vote_window_sync_queue").update({
              status: "truncated",
              completed_at: finished,
              records_discovered: taskDiscovered,
              records_upserted: taskTouched,
              pages_fetched: taskPages,
              last_error: "This sub-window still exceeds the bounded Snapshot pagination ceiling at maximum subdivision depth.",
              updated_at: finished,
            }).eq("id", task.id);
            outcomes.push({ proposal_id: task.proposal_id, window_start_at: task.window_start_at, window_end_at: task.window_end_at, status: "truncated", votes_seen: taskDiscovered });
          } else {
            const startMs = new Date(task.window_start_at).getTime();
            const endMs = new Date(task.window_end_at).getTime();
            const duration = endMs - startMs;
            const children = [];
            for (let i = 0; i < 6; i++) {
              const childStart = new Date(startMs + duration * i / 6).toISOString();
              const childEnd = new Date(startMs + duration * (i + 1) / 6).toISOString();
              if (new Date(childEnd).getTime() > new Date(childStart).getTime()) {
                children.push({
                  proposal_id: task.proposal_id,
                  space_id: task.space_id,
                  proposal_title: task.proposal_title,
                  expected_vote_count: task.expected_vote_count,
                  window_start_at: childStart,
                  window_end_at: childEnd,
                  window_depth: task.window_depth + 1,
                  status: "queued",
                  next_attempt_at: new Date().toISOString(),
                });
              }
            }
            const { error: childError } = await db.from("snapshot_governance_vote_window_sync_queue")
              .upsert(children, { onConflict: "proposal_id,window_start_at,window_end_at", ignoreDuplicates: true });
            if (childError) throw new Error("Could not enqueue subdivided windows: " + childError.message);
            const finished = new Date().toISOString();
            await db.from("snapshot_governance_vote_window_sync_queue").update({
              status: "split",
              completed_at: finished,
              records_discovered: taskDiscovered,
              records_upserted: taskTouched,
              pages_fetched: taskPages,
              last_error: "Window subdivided into six smaller time ranges to stay below the Snapshot skip ceiling.",
              updated_at: finished,
            }).eq("id", task.id);
            splitWindows++;
            outcomes.push({ proposal_id: task.proposal_id, window_start_at: task.window_start_at, window_end_at: task.window_end_at, status: "split", child_windows: children.length, votes_seen: taskDiscovered });
          }
        } else {
          const finished = new Date().toISOString();
          await db.from("snapshot_governance_vote_window_sync_queue").update({
            status: "completed",
            completed_at: finished,
            records_discovered: taskDiscovered,
            records_upserted: taskTouched,
            pages_fetched: taskPages,
            last_error: null,
            updated_at: finished,
          }).eq("id", task.id);
          outcomes.push({ proposal_id: task.proposal_id, window_start_at: task.window_start_at, window_end_at: task.window_end_at, status: "completed", votes_seen: taskDiscovered, pages: taskPages });
        }
      } catch (error) {
        failed++;
        const message = error instanceof Error ? error.message : "Unknown error";
        const limited = message.includes("HTTP 429");
        if (limited) rateLimited = true;
        const retryAt = new Date(Date.now() + (limited ? 24 : 6) * 60 * 60 * 1000).toISOString();
        await db.from("snapshot_governance_vote_window_sync_queue").update({
          status: "retry",
          completed_at: null,
          next_attempt_at: retryAt,
          records_discovered: taskDiscovered,
          records_upserted: taskTouched,
          pages_fetched: taskPages,
          last_error: message.slice(0, 1000),
          updated_at: new Date().toISOString(),
        }).eq("id", task.id);
        outcomes.push({ proposal_id: task.proposal_id, status: "retry", error: message });
        if (limited) break;
      }
    }

    const completed = new Date().toISOString();
    const status = failed > 0 ? "completed_with_warnings" : "completed";
    const { error: updateError } = await db.from("ingestion_runs").update({
      status,
      completed_at: completed,
      records_discovered: discovered,
      records_processed: touched,
      records_failed: failed,
      error_details: failed ? outcomes.filter((x) => x.error).map((x) => x.error).join("; ").slice(0, 4000) : null,
      metadata: {
        batch_windows: tasks?.length ?? 0,
        pages_fetched: pagesFetched,
        requests,
        votes_seen: discovered,
        vote_rows_touched: touched,
        failed_windows: failed,
        split_windows: splitWindows,
        terminal_truncated_windows: truncatedWindows,
        rate_limited: rateLimited,
        pagination_strategy: "time-sliced Snapshot votes using created_gte/created_lt; six-hour seed windows subdivide by six when bounded offsets saturate; each window is checkpointed independently",
        outcomes,
      },
    }).eq("id", runId);
    if (updateError) throw new Error("Could not complete ingestion log: " + updateError.message);

    return Response.json({
      success: failed === 0,
      status,
      batch_windows: tasks?.length ?? 0,
      pages_fetched: pagesFetched,
      requests,
      votes_seen: discovered,
      vote_rows_touched: touched,
      failed_windows: failed,
      split_windows: splitWindows,
      terminal_truncated_windows: truncatedWindows,
      rate_limited: rateLimited,
      ingestion_run_id: runId,
      synchronized_at: completed,
    }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (runId) await db.from("ingestion_runs").update({
      status: "failed",
      completed_at: new Date().toISOString(),
      records_failed: 1,
      error_details: message.slice(0, 4000),
    }).eq("id", runId);
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, { status: 500, headers: corsHeaders });
  }
});