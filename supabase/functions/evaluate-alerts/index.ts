import { createClient } from "npm:@supabase/supabase-js@2";

type Rule = { id: string; user_id: string; event_type: string; filters: Record<string, unknown>; enabled: boolean };
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function isServiceRole(req: Request): boolean {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\\s+/i, "").trim();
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);
  if (!isServiceRole(req)) return jsonResponse({ error: "Service-role invocation required" }, 403);

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return jsonResponse({ error: "Missing Supabase function environment" }, 500);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: rules, error: rulesError } = await db.from("alert_rules")
    .select("id,user_id,event_type,filters,enabled").eq("enabled", true).limit(500);
  if (rulesError) return jsonResponse({ error: "Could not load alert rules", detail: rulesError.message }, 500);

  let evaluated = 0, created = 0, skipped = 0;
  const errors: string[] = [];
  for (const rule of (rules ?? []) as Rule[]) {
    evaluated++;
    try {
      const filters = rule.filters ?? {};
      if (rule.event_type === "price_threshold") {
        const tokenId = asText(filters.token_id);
        const threshold = asFinite(filters.threshold_usd);
        const direction = asText(filters.direction);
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
        if (!snapshot || price === null || (direction === "above" ? price < threshold : price > threshold)) continue;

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
          .order("unlock_date", { ascending: true }).limit(100);
        if (tokenId) query = query.eq("token_id", tokenId);
        const { data: unlocks, error: unlockError } = await query;
        if (unlockError) throw unlockError;
        for (const unlock of unlocks ?? []) {
          const { data: token, error: tokenError } = await db.from("tokens")
            .select("name,symbol").eq("id", unlock.token_id).maybeSingle();
          if (tokenError) throw tokenError;
          if (!token) continue;
          const eventKey = `unlock:${unlock.id}`;
          const when = new Date(unlock.unlock_date).toISOString();
          const pct = asFinite(unlock.percentage_of_total_supply);
          const amount = asFinite(unlock.unlock_amount);
          const details = [pct === null ? null : `${pct}% of total supply`, amount === null ? null : `${amount} tokens`, asText(unlock.allocation_category) || null].filter(Boolean).join(" · ");
          const { data: insertData, error: insertError } = await db.from("alert_notifications").upsert({
            user_id: rule.user_id, alert_rule_id: rule.id, event_key,
            title: `${token.name} verified unlock approaching`,
            message: `A verified token unlock is scheduled for ${when}.${details ? " " + details + "." : ""}`,
            payload: { unlock_id: unlock.id, token_id: unlock.token_id, unlock_date: unlock.unlock_date, verification_status: unlock.verification_status },
          }, { onConflict: "alert_rule_id,event_key", ignoreDuplicates: true }).select("id");
          if (insertError) throw insertError;
          if (Array.isArray(insertData) && insertData.length > 0) created++;
        }
        continue;
      }

      // Other UI rule types are stored but intentionally not evaluated yet.
      skipped++;
    } catch (error) {
      errors.push(`${rule.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return jsonResponse({ ok: errors.length === 0, rules_evaluated: evaluated, notifications_inserted_or_already_present: created, rules_skipped: skipped, errors });
});
