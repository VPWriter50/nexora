/**
 * NEXORA provider adapter boundary.
 *
 * This module deliberately contains no provider-specific network client.
 * A provider implementation supplies a mapper after its legal/technical
 * onboarding is complete. The boundary withholds output by default.
 *
 * Open/on-chain dataset research is tracked separately in data-sources/catalog.json.
 * Listing a source there never creates a permission record or enables this adapter.
 */
import {
  validateMarketObservation,
  evaluateMarketDisplayGate,
} from "./contract.mjs";

export function createMarketDataAdapter({
  providerId,
  mapPayload,
  resolvePermission,
  now = () => new Date(),
}) {
  if (typeof providerId !== "string" || !providerId.trim()) {
    throw new TypeError("providerId is required.");
  }
  if (typeof mapPayload !== "function") {
    throw new TypeError("mapPayload must be a function.");
  }
  if (typeof resolvePermission !== "function") {
    throw new TypeError("resolvePermission must be a function.");
  }

  return Object.freeze({
    providerId,

    async ingest(payload, context = {}) {
      let observation;
      try {
        observation = await mapPayload(payload, context);
      } catch {
        return { state: "withheld", reason: "PROVIDER_MAPPING_FAILED", observation: null };
      }

      if (!observation || observation.source_id !== providerId) {
        return { state: "withheld", reason: "PROVIDER_ID_MISMATCH", observation: null };
      }

      const structural = validateMarketObservation(observation);
      if (!structural.valid) {
        return { state: "withheld", reason: structural.code, observation: null };
      }

      let permission;
      try {
        permission = await resolvePermission(observation.licence_record_id);
      } catch {
        return { state: "withheld", reason: "PERMISSION_LOOKUP_FAILED", observation: null };
      }

      const gate = evaluateMarketDisplayGate(observation, permission, now());
      if (!gate.allowed) {
        return { state: "withheld", reason: gate.reason, observation: null };
      }

      // Return only the normalized allowlisted envelope, never provider payload.
      const publicObservation = {
        asset_id: observation.asset_id,
        symbol: observation.symbol,
        name: observation.name,
        source_id: observation.source_id,
        source_label: observation.source_label,
        source_url: observation.source_url,
        metric_key: observation.metric_key,
        metric_value: observation.metric_value,
        quote_currency: observation.quote_currency,
        observed_at: observation.observed_at,
        received_at: observation.received_at,
        freshness_state: gate.state,
        quality_state: observation.quality_state,
        methodology_version: observation.methodology_version,
        attribution_text: observation.attribution_text,
        attribution_url: observation.attribution_url,
        licence_record_id: observation.licence_record_id,
      };

      return { state: gate.state, reason: gate.reason, observation: publicObservation };
    },
  });
}
