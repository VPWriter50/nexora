import { createClient } from "npm:@supabase/supabase-js@2";

type Rule = { id: string; user_id: string; event_type: string; filters: Record<string, unknown>; enabled: boolean };
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function isServiceRole(req: Request): boolean {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const encoded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")));
    return claims.role === "service_role";
  } catch { return false; }
}
function asText(v: unknown): string { return typeof v === "string" ? v.trim() : ""; }
function asFinite(v: unknown): number | null {
  if (typeof v !== "number" && typeof v !== "string") return null;
  if (String(v).trim() === "") return null;
  const n = Number(v); return Number.isFinite(n) ? n : null;
}
function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function isFreshSnapshot(snapshot: { observed_at?: string | null }, maxAgeHours: number, nowMs = Date.now()): boolean {
  const observedAt = Date.parse(snapshot.observed_at ?? "");
  if (!Number.isFinite(observedAt)) return false;
  const ageMs = nowMs - observedAt;
  return ageMs >= 0 && ageMs <= maxAgeHours * 60 * 60 * 1000;
}

async function fetchAllPages<T>(
  makeQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pageSize = 500,
  maxRows = 5000,
): Promise<{ rows: T[]; truncated: boolean }> {
  const rows: T[] = [];
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const { data, error } = await makeQuery(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);
  if (!isServiceRole(req)) return jsonResponse({ error: "Service-role invocation required" }, 403);

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return jsonResponse({ error: "Missing Supabase function environment" }, 500);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  let loadedRules: { rows: Rule[]; truncated: boolean };
  try {
    loadedRules = await fetchAllPages<Rule>((from, to) => db.from("alert_rules")
      .select("id,user_id,event_type,filters,enabled").eq("enabled", true)
      .order("created_at", { ascending: true }).range(from, to));
  } catch (error) {
    return jsonResponse({ error: "Could not load alert rules", detail: error instanceof Error ? error.message : String(error) }, 500);
  }

  let evaluated = 0, created = 0, skipped = 0, unlockRowsTruncated = false;
  const errors: string[] = [];
  for (const rule of loadedRules.rows) {
    evaluated++;
    try {
      const filters = rule.filters ?? {};
      if (rule.event_type === "price_threshold") {
        const tokenId = asText(filters.token_id);
        const threshold = asFinite(filters.threshold_usd);
        const direction = asText(filters.direction);
        const maxAgeHours = Math.min(168, Math.max(1, Math.floor(asFinite(filters.max_snapshot_age_hours) ?? 48)));
        if (!tokenId || threshold === null || !["above", "below"].includes(direction)) { skipped++; continue; }

        const { data: token, error: tokenError } = await db.from("tokens")
          .select("id,name,symbol").eq("id", tokenId).maybeSingle();
        if (tokenError) throw tokenError;
        if (!token) { skipped++; continue; }
        const { data: snapshot, error: snapshotError } = await db.from("token_market_snapshots")
          .select("id,price_usd,observed_at,provider_id").eq("token_id", tokenId)
          .not("price_usd", "is", null).order("observed_at", { ascending: false }).limit(1).maybeSingle();
        if (snapshotError) throw snapshotError;
        const price = asFinite(snapshot?.price_usd);
        if (!snapshot || !isFreshSnapshot(snapshot, maxAgeHours) || price === null ||
          (direction === "above" ? price < threshold : price > threshold)) continue;

        const eventKey = `price:${tokenId}:${direction}:${threshold}`;
        const { data: insertData, error: insertError } = await db.from("alert_notifications").upsert({
          user_id: rule.user_id, alert_rule_id: rule.id, event_key: eventKey,
          title: `${token.name} price threshold reached`,
          message: `${token.symbol || token.name} is ${direction} ${threshold}; latest recorded price is ${price} USD.`,
          payload: { token_id: tokenId, snapshot_id: snapshot.id, price_usd: price, threshold_usd: threshold, direction, observed_at: snapshot.observed_at },
        }, { onConflict: "alert_rule_id,event_key", ignoreDuplicates: true }).select("id");
        if (insertError) throw insertError;
        if (Array.isArray(insertData) && insertData.length > 0) created++;
        continue;
      }

      if (rule.event_type === "token_unlock") {
        const tokenId = asText(filters.token_id);
        const daysAhead = Math.min(90, Math.max(1, Math.floor(asFinite(filters.days_ahead) ?? 7)));
        let query = db.from("token_unlocks")
          .select("id,token_id,unlock_date,unlock_amount,percentage_of_total_supply,allocation_category,verification_status")
          .eq("verification_status", "verified")
          .gte("unlock_date", new Date().toISOString())
          .lte("unlock_date", new Date(Date.now() + daysAhead * 86400000).toISOString())
          .order("unlock_date", { ascending: true });
        if (tokenId) query = query.eq("token_id", tokenId);
        const unlockPage = await fetchAllPages<any>((from, to) => query.range(from, to), 500, 5000);
        unlockRowsTruncated ||= unlockPage.truncated;
        const unlocks = unlockPage.rows;
        const tokenIds = [...new Set(unlocks.map((unlock: any) => unlock.token_id).filter(Boolean))];
        const { data: tokenRows, error: tokenError } = tokenIds.length
          ? await db.from("tokens").select("id,name,symbol").in("id", tokenIds)
          : { data: [], error: null };
        if (tokenError) throw tokenError;
        const tokenById = new Map((tokenRows ?? []).map((token: any) => [token.id, token]));
        for (const unlock of unlocks) {
          const token = tokenById.get(unlock.token_id) as { name: string; symbol: string | null } | undefined;
          if (!token) continue;
          const eventKey = `unlock:${unlock.id}`;
          const when = new Date(unlock.unlock_date).toISOString();
          const pct = asFinite(unlock.percentage_of_total_supply);
          const amount = asFinite(unlock.unlock_amount);
          const details = [pct === null ? null : `${pct}% of total supply`, amount === null ? null : `${amount} tokens`, asText(unlock.allocation_category) || null].filter(Boolean).join(" · ");
          const { data: insertData, error: insertError } = await db.from("alert_notifications").upsert({
            user_id: rule.user_id, alert_rule_id: rule.id, event_key: eventKey,
            title: `${token.name} verified unlock approaching`,
            message: `A verified token unlock is scheduled for ${when}.${details ? " " + details + "." : ""}`,
            payload: { unlock_id: unlock.id, token_id: unlock.token_id, unlock_date: unlock.unlock_date, verification_status: unlock.verification_status },
          }, { onConflict: "alert_rule_id,event_key", ignoreDuplicates: true }).select("id");
          if (insertError) throw insertError;
          if (Array.isArray(insertData) && insertData.length > 0) created++;
        }
        continue;
      }

      if (rule.event_type === "intelligence_update") {
        const hours = Math.min(168, Math.max(1, Math.floor(asFinite(filters.since_hours) ?? 24)));
        const allowedTypes = ["github_security_advisory", "official_project_announcement"];
        const requestedTypes = Array.isArray(filters.record_types) ? filters.record_types.map(asText).filter((x) => allowedTypes.includes(x)) : allowedTypes;
        if (!requestedTypes.length) { skipped++; continue; }
        const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
        const page = await fetchAllPages<any>((from, to) => db.from("ingestion_records")
          .select("id,provider_id,external_record_id,record_type,source_url,normalized_payload,collected_at,processing_status")
          .in("record_type", requestedTypes).eq("processing_status", "accepted")
          .gte("collected_at", cutoff).order("collected_at", { ascending: false }).range(from, to), 500, 5000);
        for (const record of page.rows) {
          const payload = record.normalized_payload ?? {};
          const severity = asText(payload.severity).toLowerCase();
          const requestedSeverity = asText(filters.minimum_severity).toLowerCase();
          const rank: Record<string, number> = { low: 1, moderate: 2, medium: 2, high: 3, critical: 4 };
          // Reject invalid thresholds instead of treating them as rank zero (which
          // would silently disable the minimum-severity filter).
          if (requestedSeverity && !Object.hasOwn(rank, requestedSeverity)) {
            skipped++;
            errors.push(rule.id + ": invalid minimum_severity; use low, moderate, high or critical.");
            continue;
          }
          // Unknown/missing source severity never satisfies a requested threshold.
          if (requestedSeverity && (rank[severity] ?? 0) < rank[requestedSeverity]) continue;
          const eventKey = "intelligence:" + record.id;
          const label = record.record_type === "github_security_advisory" ? "Reviewed security advisory" : "Official project announcement";
          const headline = asText(payload.summary) || asText(payload.title) || asText(payload.name) || record.external_record_id;
          const { data: insertData, error: insertError } = await db.from("alert_notifications").upsert({
            user_id: rule.user_id, alert_rule_id: rule.id, event_key: eventKey,
            title: label + (severity ? " · " + severity.toUpperCase() : ""),
            message: headline.slice(0, 1000) + " This candidate was accepted by a NEXORA analyst.",
            source_url: record.source_url,
            payload: { ingestion_record_id: record.id, record_type: record.record_type, external_record_id: record.external_record_id, severity: severity || null, collected_at: record.collected_at },
          }, { onConflict: "alert_rule_id,event_key", ignoreDuplicates: true }).select("id");
          if (insertError) throw insertError;
          if (Array.isArray(insertData) && insertData.length > 0) created++;
        }
        if (page.truncated) errors.push(rule.id + ": intelligence candidate limit reached (5,000); narrow the time window.");
        continue;
      }
      // Other UI rule types are stored but intentionally not evaluated yet.
      skipped++;
    } catch (error) {
      errors.push(`${rule.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return jsonResponse({
    ok: errors.length === 0 && !loadedRules.truncated && !unlockRowsTruncated,
    rules_evaluated: evaluated,
    notifications_inserted: created,
    rules_skipped: skipped,
    rules_truncated: loadedRules.truncated,
    unlock_rows_truncated: unlockRowsTruncated,
    errors,
  });
});
