const DEFAULT_STALE_AFTER_HOURS = 24;
const FUTURE_CLOCK_SKEW_MS = 5 * 60 * 1000;

function parseTime(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

/**
 * Build a provider health summary from persisted ingestion_runs.
 * "healthy" means the latest run completed cleanly and is fresh; it is not
 * a guarantee that the upstream data is accurate or commercially reusable.
 * Materially future-dated or internally inconsistent timestamps are treated
 * as operational anomalies, never as evidence of a successful fresh run.
 */
export function summarizeProviderHealth(providers, runs, now = Date.now(), freshnessHours = {}) {
  if (!Array.isArray(providers) || !Array.isArray(runs)) {
    throw new Error("Provider health requires provider and run arrays");
  }
  const byProvider = new Map();
  for (const run of runs) {
    if (!run || typeof run.provider_id !== "string") continue;
    const list = byProvider.get(run.provider_id) ?? [];
    list.push(run);
    byProvider.set(run.provider_id, list);
  }

  return providers.map((provider) => {
    const history = (byProvider.get(provider.id) ?? []).slice().sort((a, b) =>
      (parseTime(b.started_at) ?? -Infinity) - (parseTime(a.started_at) ?? -Infinity)
    );
    const latest = history[0] ?? null;
    const latestStartedAt = parseTime(latest?.started_at);
    const latestCompletedAt = parseTime(latest?.completed_at);
    const latestTimestampAnomaly = Boolean(latest) && (
      latestStartedAt === null ||
      latestStartedAt > now + FUTURE_CLOCK_SKEW_MS ||
      (latest?.status === "completed" && latestCompletedAt === null) ||
      (latestCompletedAt !== null && (
        latestCompletedAt > now + FUTURE_CLOCK_SKEW_MS ||
        (latestStartedAt !== null && latestCompletedAt < latestStartedAt)
      ))
    );
    const latestSuccess = history.find((run) => {
      if (run.status !== "completed") return false;
      const startedAt = parseTime(run.started_at);
      const completedAt = parseTime(run.completed_at);
      return startedAt !== null && completedAt !== null &&
        startedAt <= now + FUTURE_CLOCK_SKEW_MS &&
        completedAt <= now + FUTURE_CLOCK_SKEW_MS &&
        completedAt >= startedAt;
    }) ?? null;
    const lastSuccessAt = latestSuccess ? parseTime(latestSuccess.completed_at) : null;
    const ageHours = lastSuccessAt === null ? null : Math.max(0, (now - lastSuccessAt) / 3_600_000);
    const maxAgeHours = Number.isFinite(freshnessHours[provider.slug])
      ? freshnessHours[provider.slug] : DEFAULT_STALE_AFTER_HOURS;
    let status = "never_succeeded";
    if (lastSuccessAt !== null) {
      if (ageHours > maxAgeHours) status = "stale";
      else if (latestTimestampAnomaly || (latest && latest.status !== "completed")) status = "degraded";
      else status = "healthy";
    }
    return {
      provider_id: provider.id,
      provider: provider.slug,
      health_status: status,
      latest_run_status: latest?.status ?? "no_runs",
      latest_run_started_at: latest?.started_at ?? null,
      latest_run_completed_at: latest?.completed_at ?? null,
      last_success_at: latestSuccess?.completed_at ?? null,
      last_success_age_hours: ageHours === null ? null : Math.round(ageHours * 10) / 10,
      stale_after_hours: maxAgeHours,
      timestamp_anomaly: latestTimestampAnomaly,
      timestamp_anomaly_reason: latestTimestampAnomaly
        ? "Latest run has a missing, materially future-dated or inconsistent timestamp."
        : null,
      latest_records_discovered: Number.isFinite(Number(latest?.records_discovered)) ? Number(latest.records_discovered) : null,
      latest_records_processed: Number.isFinite(Number(latest?.records_processed)) ? Number(latest.records_processed) : null,
      latest_records_failed: Number.isFinite(Number(latest?.records_failed)) ? Number(latest.records_failed) : null,
      consecutive_failed_runs: history.slice(0, history.findIndex((run) => run.status === "completed") < 0
        ? history.length : history.findIndex((run) => run.status === "completed"))
        .filter((run) => run.status !== "completed").length,
      latest_error: latest && latest.status !== "completed"
        ? (typeof latest.error_details === "string" ? latest.error_details.slice(0, 500) : null) : null,
      history_runs_considered: history.length,
      interpretation: "Operational ingestion health only; not a data-accuracy, security, licensing or endorsement verdict.",
    };
  });
}
