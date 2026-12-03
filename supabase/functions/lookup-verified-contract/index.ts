import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const API_BASE = "https://sourcify.dev/server/v2/contract";
const FIELDS = "compilation,metadata,match,creationMatch,runtimeMatch,verifiedAt";
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_REQUEST_BYTES = 4 * 1024;
const MAX_RATE_LIMIT_KEYS = 10_000;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 8;
const cache = new Map<string, { expires: number; body: unknown }>();
const requests = new Map<string, number[]>();

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

function validInput(value: unknown): value is { chainId: string; address: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return typeof input.chainId === "string" && /^\d{1,20}$/.test(input.chainId) &&
    typeof input.address === "string" && /^0x[a-fA-F0-9]{40}$/.test(input.address);
}

function allowedRate(userId: string): boolean {
  const now = Date.now();
  const recent = (requests.get(userId) ?? []).filter((stamp) => now - stamp < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    requests.set(userId, recent);
    return false;
  }
  recent.push(now);
  requests.set(userId, recent);
  if (requests.size > MAX_RATE_LIMIT_KEYS) {
    for (const [key, stamps] of requests) {
      if (!stamps.some((stamp) => now - stamp < RATE_WINDOW_MS)) requests.delete(key);
    }
    while (requests.size > MAX_RATE_LIMIT_KEYS) {
      const oldestKey = requests.keys().next().value;
      if (oldestKey === undefined) break;
      requests.delete(oldestKey);
    }
  }
  return true;
}

async function readBoundedRequestText(req: Request, maxBytes: number): Promise<string> {
  const declaredLength = Number(req.headers.get("Content-Length") ?? "");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new Error("Request body exceeded the size limit");
  }
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Request body exceeded the size limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function readBoundedResponseBytes(response: Response, maxBytes: number): Promise<Uint8Array> {
  const declaredLength = Number(response.headers.get("Content-Length") ?? "");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    await response.body?.cancel().catch(() => {});
    throw new Error("Upstream response exceeded the size limit");
  }
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Upstream response exceeded the size limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  const apiKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!token || !apiKey) return json({ error: "Sign-in is required" }, 401);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, apiKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return json({ error: "A valid signed-in user session is required" }, 401);
  if (!allowedRate(user.id)) return json({ error: "Lookup limit reached. Wait a minute before trying again." }, 429, { "Retry-After": "60" });

  let input: unknown;
  try {
    const body = await readBoundedRequestText(req, MAX_REQUEST_BYTES);
    input = JSON.parse(body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return json({ error: message.includes("size limit")
      ? "Request body exceeded the 4 KB limit"
      : "Request body must be valid JSON" }, 400);
  }
  if (!validInput(input)) return json({ error: "Provide a numeric EVM chainId and a 20-byte contract address" }, 400);

  const chainId = input.chainId;
  const address = input.address.toLowerCase();
  const key = `${chainId}:${address}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) {
    return json({ data: cached.body, cached: true, provider: "Sourcify API v2" });
  }

  const url = new URL(`${API_BASE}/${chainId}/${address}`);
  url.searchParams.set("fields", FIELDS);
  let upstream: Response;
  try {
    upstream = await fetch(url, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "NEXORA-Crypto-Intelligence/0.1 (+https://github.com/VPWriter50/nexora)",
      },
      signal: AbortSignal.timeout(15_000),
      redirect: "error",
    });
  } catch {
    return json({ error: "Sourcify could not be reached. Try again later." }, 502);
  }

  if (upstream.status === 404) return json({ error: "No verified Sourcify contract was found for this chain and address." }, 404);
  if (upstream.status === 429 || upstream.status >= 500) {
    const retryAfter = upstream.headers.get("Retry-After");
    return json({ error: "Sourcify is rate-limiting or temporarily unavailable. Wait before retrying." }, 503,
      retryAfter ? { "Retry-After": retryAfter } : {});
  }
  if (!upstream.ok) return json({ error: `Sourcify returned HTTP ${upstream.status}` }, 502);

  let bytes: Uint8Array;
  try {
    bytes = await readBoundedResponseBytes(upstream, MAX_RESPONSE_BYTES);
  } catch {
    return json({ error: "Sourcify response exceeded the size limit" }, 502);
  }
  let data: unknown;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { return json({ error: "Sourcify returned invalid JSON" }, 502); }

  if (!data || typeof data !== "object" || Array.isArray(data)) return json({ error: "Sourcify returned an unexpected response" }, 502);
  const record = data as Record<string, unknown>;
  if (String(record.chainId) !== chainId || String(record.address ?? "").toLowerCase() !== address) {
    return json({ error: "Sourcify response identity did not match the requested contract" }, 502);
  }

  if (cache.size >= 1000) {
    for (const [cacheKey, entry] of cache) if (entry.expires <= Date.now()) cache.delete(cacheKey);
    if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
  }
  cache.set(key, { expires: Date.now() + CACHE_TTL_MS, body: data });
  return json({ data, cached: false, provider: "Sourcify API v2" });
});
