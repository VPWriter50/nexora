export const MAX_TEXT_RESPONSE_BYTES = 2 * 1024 * 1024;
export const MAX_JSON_RESPONSE_BYTES = 12 * 1024 * 1024;

const defaultDelay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export async function fetchWithRetry(
  url,
  headers = {},
  fetcher = fetch,
  delay = defaultDelay,
) {
  const host = new URL(url).host;
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetcher(url, {
      headers,
      signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) return response;

    const retryable = [429, 500, 502, 503, 504].includes(response.status);
    const retryAfterHeader = response.headers.get("retry-after");
    const retryAfterNumber = Number(retryAfterHeader ?? "");
    const retryAfterDate = retryAfterHeader ? Date.parse(retryAfterHeader) : Number.NaN;
    const retryAfterMs = !retryAfterHeader
      ? 0
      : Number.isFinite(retryAfterNumber) && retryAfterNumber > 0
        ? retryAfterNumber * 1000
        : Number.isFinite(retryAfterDate)
          ? Math.max(0, retryAfterDate - Date.now())
          : 0;

    if (!retryable || attempt === 2 || retryAfterMs > 5000) {
      await response.body?.cancel().catch(() => {});
      throw new Error("HTTP " + response.status + " from " + host +
        (retryAfterHeader ? "; retry-after=" + retryAfterHeader : ""));
    }

    const delayMs = retryAfterMs > 0 ? retryAfterMs : 500 * (attempt + 1);
    await response.body?.cancel().catch(() => {});
    await delay(delayMs);
  }
  throw new Error("Request failed from " + host);
}

export async function readBoundedText(response, maxBytes) {
  const declaredLength = Number(response.headers.get("content-length") ?? "");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    await response.body?.cancel().catch(() => {});
    throw new Error("Response exceeded the " + maxBytes + " byte safety limit");
  }
  if (!response.body) return "";

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let output = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Response exceeded the " + maxBytes + " byte safety limit");
      }
      output += decoder.decode(value, { stream: true });
    }
    output += decoder.decode();
    return output;
  } finally {
    reader.releaseLock();
  }
}

export async function getText(url, headers = {}, fetcher = fetch, delay = defaultDelay) {
  const response = await fetchWithRetry(url, {
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml",
    "User-Agent": "NEXORA-Research-Platform/1.0",
    ...headers,
  }, fetcher, delay);
  return await readBoundedText(response, MAX_TEXT_RESPONSE_BYTES);
}

export async function getJson(url, headers = {}, fetcher = fetch, delay = defaultDelay) {
  const response = await fetchWithRetry(url, {
    "Accept": "application/json",
    "User-Agent": "NEXORA-Research-Platform/1.0",
    ...headers,
  }, fetcher, delay);
  const body = await readBoundedText(response, MAX_JSON_RESPONSE_BYTES);
  try {
    return JSON.parse(body);
  } catch {
    throw new Error("Invalid JSON response from " + new URL(url).host);
  }
}
