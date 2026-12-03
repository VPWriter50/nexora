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
    const claims = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")));
    return claims.role === "service_role";
  } catch { return false; }
}

const normalizeSymbol = (value: unknown): string =>
  typeof value === "string" ? value.trim().toUpperCase() : "";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Only POST is supported." }, { status: 405, headers: corsHeaders });
  if (!hasServiceRoleClaim(req)) return Response.json({ error: "Forbidden: service-role scheduler token required." }, { status: 403, headers: corsHeaders });

  let supabase: ReturnType<typeof createClient> | null = null;
  let runId: string | null = null;
  let discovered = 0;
  let processed = 0;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const cmcKey = Deno.env.get("COINMARKETCAP_API_KEY");
    if (!supabaseUrl || !serviceKey) throw new Error("Supabase server configuration is missing.");
    if (!cmcKey) throw new Error("COINMARKETCAP_API_KEY secret is not configured.");

    supabase = createClient(supabaseUrl, serviceKey);
    const { data: provider, error: providerError } = await supabase
      .from("data_providers").select("id").eq("slug", "coinmarketcap").single();
    if (providerError || !provider) throw new Error("CoinMarketCap provider is not registered.");

    const { data: run, error: runError } = await supabase.from("ingestion_runs").insert({
      provider_id: provider.id,
      run_type: "token_market_sync",
      status: "running",
      started_at: new Date().toISOString(),
      records_discovered: 0,
      records_processed: 0,
      records_failed: 0,
      metadata: {
        provider: "CoinMarketCap",
        endpoint: "/v3/cryptocurrency/listings/latest",
        requested_limit: 250,
        convert: "USD",
        matching: "persisted CMC ID; then unique exact contract address; then unique case-normalized symbol on both sides",
      },
    }).select("id").single();
    if (runError || !run) throw new Error(`Could not create ingestion run: ${runError?.message ?? "unknown error"}`);
    runId = run.id;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let response: Response;
    try {
      response = await fetch("https://pro-api.coinmarketcap.com/v3/cryptocurrency/listings/latest?start=1&limit=250&convert=USD", {
        headers: { "X-CMC_PRO_API_KEY": cmcKey, "Accept": "application/json" },
        signal: controller.signal,
      });
    } finally { clearTimeout(timeout); }
    if (!response.ok) throw new Error(`CoinMarketCap API returned HTTP ${response.status}; check key, plan access and rate limits.`);
    const payload = await response.json();
    if (!Array.isArray(payload?.data)) throw new Error("Unexpected CoinMarketCap listings response.");

    const assets = payload.data.filter((a: any) =>
      Number.isSafeInteger(Number(a.id)) &&
      normalizeSymbol(a.symbol) &&
      Array.isArray(a.quote) &&
      Number.isFinite(a.quote[0]?.price)
    );
    discovered = assets.length;

    // Fetch the small NEXORA token inventory and normalize symbols in memory.
    // This avoids PostgREST's case-sensitive .in() lookup missing lowercase symbols.
    const { data: tokens, error: tokenError } = await supabase
      .from("tokens")
      .select("id,symbol,coinmarketcap_id,platforms")
      .limit(1000);
    if (tokenError) throw new Error(`NEXORA token lookup failed: ${tokenError.message}`);
    if ((tokens ?? []).length >= 1000) throw new Error("Token lookup reached its safety limit; refusing potentially incomplete matching.");

    const bySymbol = new Map<string, any[]>();
    const byCmcId = new Map<number, any[]>();
    const byContractAddress = new Map<string, any[]>();
    const normalizeAddress = (value: unknown): string => {
      if (typeof value !== "string" || !value.trim()) return "";
      const address = value.trim();
      return /^0x[0-9a-fA-F]+$/.test(address) ? address.toLowerCase() : address;
    };
    for (const token of tokens ?? []) {
      const symbol = normalizeSymbol(token.symbol);
      if (symbol) bySymbol.set(symbol, [...(bySymbol.get(symbol) ?? []), token]);
      if (token.coinmarketcap_id !== null && token.coinmarketcap_id !== undefined) {
        const cmcId = Number(token.coinmarketcap_id);
        if (Number.isSafeInteger(cmcId)) byCmcId.set(cmcId, [...(byCmcId.get(cmcId) ?? []), token]);
      }
      const platformAddresses = token.platforms && typeof token.platforms === "object"
        ? Object.values(token.platforms) : [];
      for (const rawAddress of platformAddresses) {
        const address = normalizeAddress(rawAddress);
        if (address) {
          const existing = byContractAddress.get(address) ?? [];
          if (!existing.some((item) => item.id === token.id)) {
            byContractAddress.set(address, [...existing, token]);
          }
        }
      }
      const primaryAddress = normalizeAddress(token.contract_address);
      if (primaryAddress) {
        const existing = byContractAddress.get(primaryAddress) ?? [];
        if (!existing.some((item) => item.id === token.id)) {
          byContractAddress.set(primaryAddress, [...existing, token]);
        }
      }
    }

    const cmcSymbolCounts = new Map<string, number>();
    for (const asset of assets) {
      const symbol = normalizeSymbol(asset.symbol);
      cmcSymbolCounts.set(symbol, (cmcSymbolCounts.get(symbol) ?? 0) + 1);
    }

    const observedAt = new Date().toISOString();
    const rows: any[] = [];
    const idMappings: { tokenId: string; cmcId: number }[] = [];
    let skippedUnmatchedOrAmbiguous = 0;

    for (const asset of assets) {
      const cmcId = Number(asset.id);
      const symbol = normalizeSymbol(asset.symbol);
      const idMatches = byCmcId.get(cmcId) ?? [];
      let token: any | null = null;

      if (idMatches.length === 1) {
        token = idMatches[0];
      } else if (idMatches.length > 1) {
        skippedUnmatchedOrAmbiguous++;
        continue;
      } else {
        // Bootstrap a durable provider ID only when the symbol is unique on
        // both sides and the NEXORA token has no conflicting CMC ID.
        const cmcContractAddress = normalizeAddress(asset.platform?.token_address);
        const contractMatches = cmcContractAddress
          ? byContractAddress.get(cmcContractAddress) ?? []
          : [];
        if (contractMatches.length === 1) {
          token = contractMatches[0];
        } else if (contractMatches.length > 1) {
          skippedUnmatchedOrAmbiguous++;
          continue;
        } else {
          const symbolMatches = bySymbol.get(symbol) ?? [];
          if (cmcSymbolCounts.get(symbol) !== 1 || symbolMatches.length !== 1) {
            skippedUnmatchedOrAmbiguous++;
            continue;
          }
          token = symbolMatches[0];
        }
        if (token.coinmarketcap_id !== null && token.coinmarketcap_id !== undefined &&
            Number(token.coinmarketcap_id) !== cmcId) {
          skippedUnmatchedOrAmbiguous++;
          continue;
        }
        if (token.coinmarketcap_id === null || token.coinmarketcap_id === undefined) {
          idMappings.push({ tokenId: token.id, cmcId });
          token.coinmarketcap_id = cmcId;
          byCmcId.set(cmcId, [token]);
        }
      }

      const quote = asset.quote[0];
      rows.push({
        token_id: token.id,
        provider_id: provider.id,
        price_usd: quote.price,
        market_cap_usd: quote.market_cap ?? null,
        volume_24h_usd: quote.volume_24h ?? null,
        price_change_24h_percent: quote.percent_change_24h ?? null,
        circulating_supply: asset.circulating_supply ?? null,
        total_supply: asset.total_supply ?? null,
        max_supply: asset.max_supply ?? null,
        observed_at: observedAt,
        raw_payload: {
          cmc_id: asset.id,
          name: asset.name,
          symbol: asset.symbol,
          slug: asset.slug,
          cmc_rank: asset.cmc_rank,
          last_updated: asset.last_updated,
          platform: asset.platform ?? null,
          quote,
        },
      });
    }

    // Persist newly verified numeric IDs before writing snapshots. The unique
    // partial index prevents one CMC ID from being assigned to two NEXORA tokens.
    for (const mapping of idMappings) {
      const { error } = await supabase.from("tokens")
        .update({ coinmarketcap_id: mapping.cmcId })
        .eq("id", mapping.tokenId)
        .is("coinmarketcap_id", null);
      if (error) throw new Error(`Could not persist verified CMC asset ID: ${error.message}`);
    }

    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500);
      const { error } = await supabase.from("token_market_snapshots").insert(batch);
      if (error) throw new Error(`Market snapshot insert failed: ${error.message}`);
      processed += batch.length;
    }

    const completedAt = new Date().toISOString();
    const status = skippedUnmatchedOrAmbiguous ? "completed_with_warnings" : "completed";
    const { error: finishError } = await supabase.from("ingestion_runs").update({
      status,
      completed_at: completedAt,
      records_discovered: discovered,
      records_processed: processed,
      records_failed: 0,
      metadata: {
        provider: "CoinMarketCap",
        endpoint: "/v3/cryptocurrency/listings/latest",
        requested_limit: 250,
        matched_unique_tokens: processed,
        newly_persisted_cmc_ids: idMappings.length,
        matching_methods: { persisted_id: "first", exact_contract_address: "second", unique_symbol: "third" },
        skipped_unmatched_or_ambiguous: skippedUnmatchedOrAmbiguous,
        api_credit_count: payload?.status?.credit_count ?? null,
        api_timestamp: payload?.status?.timestamp ?? null,
      },
    }).eq("id", runId);
    if (finishError) throw new Error(`Could not complete ingestion log: ${finishError.message}`);

    return Response.json({
      success: true,
      status,
      provider: "CoinMarketCap",
      records_discovered: discovered,
      market_snapshots_saved: processed,
      newly_persisted_cmc_ids: idMappings.length,
      skipped_unmatched_or_ambiguous: skippedUnmatchedOrAmbiguous,
      ingestion_run_id: runId,
      synchronized_at: completedAt,
    }, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("NEXORA CoinMarketCap ingestion failed:", message);
    if (supabase && runId) {
      await supabase.from("ingestion_runs").update({
        status: "failed",
        completed_at: new Date().toISOString(),
        records_discovered: discovered,
        records_processed: processed,
        records_failed: 1,
        error_details: message,
      }).eq("id", runId);
    }
    return Response.json({ success: false, error: message, ingestion_run_id: runId }, { status: 500, headers: corsHeaders });
  }
});
