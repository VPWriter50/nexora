
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const platformNames: Record<string, string> = {
  ethereum: "Ethereum",
  "polygon-pos": "Polygon",
  "binance-smart-chain": "BNB Chain",
  "arbitrum-one": "Arbitrum",
  "optimistic-ethereum": "Optimism",
  base: "Base",
  solana: "Solana",
  avalanche: "Avalanche",
  fantom: "Fantom",
  tron: "TRON",
  "the-open-network": "TON",
  aptos: "Aptos",
  sui: "Sui",
  "near-protocol": "NEAR",
  zksync: "zkSync Era",
  linea: "Linea",
  mantle: "Mantle",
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
    // 1. Load server configuration
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const coinGeckoKey = Deno.env.get("COINGECKO_API_KEY");

    if (!supabaseUrl || !serviceKey || !coinGeckoKey) {
      throw new Error("Required server configuration is missing.");
    }

    supabase = createClient(supabaseUrl, serviceKey) as SupabaseAdmin;

    // 2. Find CoinGecko provider
    const { data: provider, error: providerError } =
      await supabase
        .from("data_providers")
        .select("id")
        .eq("slug", "coingecko")
        .single();

    if (providerError || !provider) {
      throw new Error("CoinGecko provider is not registered.");
    }

    // 3. Create ingestion log
    const { data: run, error: runError } =
      await supabase
        .from("ingestion_runs")
        .insert({
          provider_id: provider.id,
          run_type: "token_market_sync",
          status: "running",
          started_at: new Date().toISOString(),
          records_discovered: 0,
          records_processed: 0,
          records_failed: 0,
          metadata: {
            provider: "CoinGecko",
            endpoint: "/coins/markets",
            market: "USD",
            requested_assets: 100,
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

    // 4. Retrieve top 100 cryptocurrencies
    const apiUrl = new URL(
      "https://api.coingecko.com/api/v3/coins/markets"
    );

    apiUrl.searchParams.set("vs_currency", "usd");
    apiUrl.searchParams.set("order", "market_cap_desc");
    apiUrl.searchParams.set("per_page", "100");
    apiUrl.searchParams.set("page", "1");
    apiUrl.searchParams.set("sparkline", "false");
    apiUrl.searchParams.set(
      "price_change_percentage",
      "24h"
    );

    const response = await fetch(apiUrl.toString(), {
      headers: {
        "x-cg-demo-api-key": coinGeckoKey,
        "Accept": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(
        `CoinGecko API returned HTTP ${response.status}`
      );
    }

    const coins = await response.json();

    if (!Array.isArray(coins)) {
      throw new Error("Unexpected CoinGecko API response.");
    }

    recordsDiscovered = coins.length;

    // 5. Validate returned assets
    const validCoins = coins.filter(
      (coin: any) =>
        typeof coin.id === "string" &&
        typeof coin.name === "string" &&
        coin.name.trim().length > 0
    );

    // 6. Retrieve existing blockchain classifications
    const coinIds = validCoins.map((coin: any) => coin.id);

    const { data: existingTokens, error: existingError } =
      await supabase
        .from("tokens")
        .select(
          "id, coingecko_id, blockchain, asset_platform_id, platforms"
        )
        .in("coingecko_id", coinIds);

    if (existingError) {
      throw new Error(
        `Existing token lookup failed: ${existingError.message}`
      );
    }

    const existingTokenMap = new Map<string, any>(
      (existingTokens ?? []).map((token: any) => [
        token.coingecko_id,
        token,
      ])
    );

    // 7. Retrieve CoinGecko blockchain metadata
    const coinMetadata = new Map<string, any>();

    try {
      const coinListUrl = new URL(
        "https://api.coingecko.com/api/v3/coins/list"
      );

      coinListUrl.searchParams.set(
        "include_platform",
        "true"
      );

      const coinListResponse = await fetch(
        coinListUrl.toString(),
        {
          headers: {
            "x-cg-demo-api-key": coinGeckoKey,
            "Accept": "application/json",
          },
        }
      );

      if (!coinListResponse.ok) {
        throw new Error(
          `Metadata API returned HTTP ${coinListResponse.status}`
        );
      }

      const coinList = await coinListResponse.json();

      if (!Array.isArray(coinList)) {
        throw new Error("Invalid CoinGecko metadata response.");
      }

      for (const coin of coinList) {
        if (coin.id) {
          coinMetadata.set(coin.id, coin);
        }
      }
    } catch (metadataError) {
      console.error(
        "Blockchain metadata unavailable:",
        metadataError
      );
    }

    // 8. Prepare token registry records
    const tokenRows = validCoins.map((coin: any) => {
      const metadata = coinMetadata.get(coin.id);
      const existing = existingTokenMap.get(coin.id);

      const platforms =
        metadata?.platforms &&
        typeof metadata.platforms === "object"
          ? metadata.platforms
          : {};

      const platformEntries = Object.entries(platforms).filter(
        ([_, address]) =>
          typeof address === "string" &&
          address.trim().length > 0
      );

      const primaryPlatform =
        platformEntries[0]?.[0] ?? null;

      const inferredBlockchain = primaryPlatform
        ? platformNames[primaryPlatform] ?? primaryPlatform
        : null;

      // Preserve an existing blockchain classification.
      // Only use CoinGecko's mapping when no classification exists.
      const blockchain =
        existing?.blockchain || inferredBlockchain;

      return {
        coingecko_id: coin.id,
        name: coin.name.trim(),
        symbol: coin.symbol ?? null,

        circulating_supply:
          coin.circulating_supply ?? null,

        total_supply:
          coin.total_supply ?? null,

        ...(blockchain
          ? { blockchain }
          : {}),

        ...(metadata
          ? {
              asset_platform_id:
                primaryPlatform ??
                existing?.asset_platform_id ??
                null,

              platforms:
                platformEntries.length > 0
                  ? platforms
                  : existing?.platforms ?? {},
            }
          : {}),
      };
    });

    // 9. Insert or update tokens
    const { data: savedTokens, error: tokenError } =
      await supabase
        .from("tokens")
        .upsert(tokenRows, {
          onConflict: "coingecko_id",
        })
        .select("id, coingecko_id");

    if (tokenError) {
      throw new Error(
        `Token storage failed: ${tokenError.message}`
      );
    }

    const tokenIds = new Map(
      (savedTokens ?? []).map((token: any) => [
        token.coingecko_id,
        token.id,
      ])
    );

    // 10. Prepare historical market snapshots
    const observedAt = new Date().toISOString();

    const snapshotRows = validCoins
      .filter((coin: any) => tokenIds.has(coin.id))
      .map((coin: any) => ({
        token_id: tokenIds.get(coin.id),
        provider_id: provider.id,

        price_usd:
          coin.current_price ?? null,

        market_cap_usd:
          coin.market_cap ?? null,

        volume_24h_usd:
          coin.total_volume ?? null,

        price_change_24h_percent:
          coin.price_change_percentage_24h ?? null,

        circulating_supply:
          coin.circulating_supply ?? null,

        total_supply:
          coin.total_supply ?? null,

        max_supply:
          coin.max_supply ?? null,

        observed_at: observedAt,
        raw_payload: coin,
      }));

    // 11. Save historical market snapshots
    const { error: snapshotError } = await supabase
      .from("token_market_snapshots")
      .insert(snapshotRows);

    if (snapshotError) {
      throw new Error(
        `Market snapshot storage failed: ${snapshotError.message}`
      );
    }

    recordsProcessed = snapshotRows.length;

    // 12. Complete ingestion log
    const completedAt = new Date().toISOString();

    const { error: completionError } = await supabase
      .from("ingestion_runs")
      .update({
        status: "completed",
        completed_at: completedAt,
        records_discovered: recordsDiscovered,
        records_processed: recordsProcessed,
        records_failed:
          recordsDiscovered - recordsProcessed,
      })
      .eq("id", ingestionRunId);

    if (completionError) {
      throw new Error(
        `Ingestion log update failed: ${completionError.message}`
      );
    }

    // 13. Return synchronization report
    return Response.json(
      {
        success: true,
        provider: "CoinGecko",
        records_received: recordsDiscovered,
        tokens_saved: savedTokens?.length ?? 0,
        market_snapshots_saved: recordsProcessed,
        metadata_records_available: coinMetadata.size,
        ingestion_run_id: ingestionRunId,
        synchronized_at: completedAt,
        message:
          "NEXORA token market and metadata synchronization completed.",
      },
      { headers: corsHeaders }
    );

  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unknown error";

    console.error("NEXORA CoinGecko error:", error);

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
