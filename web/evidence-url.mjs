// Normalize analyst-supplied corroborating evidence URLs before acceptance.
// Evidence links must be public HTTPS hostnames, not credential-bearing or local URLs.
export function normalizePrimaryEvidenceUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (!host.includes('.') || host.includes(':') || /^\\d+(?:\\.\\d+){3}$/.test(host)) return null;
    if (['localhost', 'localhost.', 'local', 'internal', 'test', 'invalid', 'example'].some(suffix => host === suffix || host.endsWith('.' + suffix))) return null;
    return url.href;
  } catch {
    return null;
  }
}
