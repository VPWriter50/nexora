/**
 * Deterministic, offline reconciliation for validated fixture-pipeline batches.
 * Audit helper only: never repairs, persists, publishes, or grants source rights.
 */
const nonEmpty = (v) => typeof v === "string" && v.trim().length > 0;
const stable = (v) => v == null ? null : String(v);

function canonicalIdentity(o) {
  const chain = o.chain_id, type = o.entity_type, tx = o.transaction_hash;
  const address = o.addresses?.[0];
  switch (type) {
    case "block": return o.block_number != null ? `${chain}|block|${o.block_number}` : null;
    case "transaction": return tx ? `${chain}|transaction|${tx}` : null;
    case "token_transfer":
    case "event_log":
      return tx && o.event_index != null ? `${chain}|${type}|${tx}|${o.event_index}` : null;
    case "trace":
      return tx && nonEmpty(o.source_record_id) ? `${chain}|trace|${tx}|${o.source_record_id}` : null;
    case "contract":
      return address && o.block_number != null ? `${chain}|contract|${address}|${o.block_number}` : null;
    default: return null;
  }
}

function comparableFacts(o) {
  return JSON.stringify({
    chain_id: o.chain_id, entity_type: o.entity_type,
    block_number: stable(o.block_number), block_hash: o.block_hash ?? null,
    transaction_hash: o.transaction_hash ?? null,
    transaction_index: o.transaction_index ?? null, event_index: o.event_index ?? null,
    asset_id: o.asset_id ?? null, addresses: [...(o.addresses ?? [])].sort(),
    observed_at: o.observed_at,
  });
}

/**
 * Reconcile outputs from runOfflineFixturePipeline; input batches must have
 * stable batch_id values. Results are audit-only and always non-publishable.
 */
export function reconcileOfflineDataset({ datasetId, batches, expectedSchemaVersion } = {}) {
  const sideEffects = { network_requests: 0, database_writes: 0, provider_activation: false };
  const reject = (reason) => ({
    valid: false, state: "rejected", reason, dataset_id: datasetId ?? null,
    publishable: false, rights_state: "withheld_pending_rights_review", side_effects: sideEffects,
  });
  if (!nonEmpty(datasetId)) return reject("DATASET_ID_REQUIRED");
  if (!Array.isArray(batches) || batches.length === 0) return reject("NON_EMPTY_BATCHES_REQUIRED");

  const invalidBatches = [], batchIds = new Set(), batchSummaries = [];
  const observations = [], schemas = new Set(), sourceOwners = new Map(), canonicalOwners = new Map();
  const duplicateSourceRecords = [], duplicateCanonicalRecords = [], crossSourceConflicts = [], schemaMismatches = [];

  batches.forEach((batch, batchIndex) => {
    if (!batch || typeof batch !== "object" || !nonEmpty(batch.batch_id) ||
        !nonEmpty(batch.source_id) || !nonEmpty(batch.chain) ||
        !Array.isArray(batch.observations) || batch.observations.length === 0) {
      invalidBatches.push({ batch_index: batchIndex, reason: "BATCH_METADATA_OR_OBSERVATIONS_INVALID" });
      return;
    }
    if (batchIds.has(batch.batch_id)) {
      invalidBatches.push({ batch_index: batchIndex, batch_id: batch.batch_id, reason: "DUPLICATE_BATCH_ID" });
      return;
    }
    batchIds.add(batch.batch_id);
    const batchSchemas = new Set();
    let mappedCount = 0;

    batch.observations.forEach((o, observationIndex) => {
      if (!o || typeof o !== "object" || !nonEmpty(o.source_id) ||
          !nonEmpty(o.source_record_id) || !nonEmpty(o.schema_version) ||
          !nonEmpty(o.chain_id) || !nonEmpty(o.entity_type)) {
        invalidBatches.push({
          batch_index: batchIndex, batch_id: batch.batch_id, observation_index: observationIndex,
          reason: "OBSERVATION_IDENTITY_OR_SCHEMA_INVALID",
        });
        return;
      }
      mappedCount++;
      schemas.add(o.schema_version);
      batchSchemas.add(o.schema_version);
      const location = { batch_id: batch.batch_id, observation_index: observationIndex };
      const sourceKey = `${o.source_id}|${o.source_record_id}`;
      if (sourceOwners.has(sourceKey)) {
        duplicateSourceRecords.push({ key: sourceKey, first: sourceOwners.get(sourceKey), duplicate: location });
      } else sourceOwners.set(sourceKey, location);

      const identity = canonicalIdentity(o);
      if (identity) {
        const facts = comparableFacts(o), prior = canonicalOwners.get(identity);
        if (prior) {
          const item = {
            identity, first: prior.location, duplicate: location,
            sources: [...new Set([prior.observation.source_id, o.source_id])],
          };
          duplicateCanonicalRecords.push(item);
          if (prior.facts !== facts && prior.observation.source_id !== o.source_id) {
            crossSourceConflicts.push({ ...item, reason: "CROSS_SOURCE_FACT_MISMATCH" });
          }
        } else canonicalOwners.set(identity, { location, observation: o, facts });
      }
      observations.push({ batch_id: batch.batch_id, observation_index: observationIndex, observation: o });
    });

    if (batchSchemas.size > 1) schemaMismatches.push({
      batch_id: batch.batch_id, versions: [...batchSchemas].sort(),
      reason: "MIXED_SCHEMA_VERSIONS_WITHIN_BATCH",
    });
    if (expectedSchemaVersion && [...batchSchemas].some((v) => v !== expectedSchemaVersion)) {
      schemaMismatches.push({
        batch_id: batch.batch_id, versions: [...batchSchemas].sort(),
        expected: expectedSchemaVersion, reason: "EXPECTED_SCHEMA_VERSION_MISMATCH",
      });
    }
    batchSummaries.push({
      batch_id: batch.batch_id, source_id: batch.source_id, chain: batch.chain,
      input_rows: Number.isSafeInteger(batch.counts?.input_rows) ? batch.counts.input_rows : null,
      mapped_rows: mappedCount,
      rejected_rows: Number.isSafeInteger(batch.counts?.rejected_rows) ? batch.counts.rejected_rows : null,
      pipeline_valid: batch.valid === true,
      rights_state: batch.rights_state ?? "unknown",
    });
  });

  if (schemas.size > 1) schemaMismatches.push({
    versions: [...schemas].sort(), reason: "DATASET_SCHEMA_VERSION_MISMATCH",
  });
  const issues = [];
  if (invalidBatches.length) issues.push("INVALID_BATCHES_OR_OBSERVATIONS");
  if (duplicateSourceRecords.length) issues.push("DUPLICATE_SOURCE_RECORDS");
  if (duplicateCanonicalRecords.length) issues.push("DUPLICATE_CANONICAL_IDENTITIES");
  if (crossSourceConflicts.length) issues.push("CROSS_SOURCE_CONFLICTS");
  if (schemaMismatches.length) issues.push("SCHEMA_VERSION_MISMATCH");
  if (batchSummaries.some((b) => !b.pipeline_valid)) issues.push("UPSTREAM_FIXTURE_VALIDATION_NOT_PASSED");
  if (batchSummaries.some((b) => b.rights_state !== "approved")) issues.push("SOURCE_RIGHTS_NOT_APPROVED");

  const structurallyClean = issues.length === 0 && batchSummaries.length === batches.length && observations.length > 0;
  return {
    valid: structurallyClean,
    state: structurallyClean ? "reconciled_fixture_only" : "review_required",
    reason: structurallyClean ? "RECONCILIATION_PASSED_NOT_RELEASED" : "RECONCILIATION_REQUIRES_REVIEW",
    dataset_id: datasetId,
    counts: {
      batches_received: batches.length, batches_accepted: batchSummaries.length,
      observations_reconciled: observations.length, distinct_schema_versions: schemas.size,
      duplicate_source_records: duplicateSourceRecords.length,
      duplicate_canonical_records: duplicateCanonicalRecords.length,
      cross_source_conflicts: crossSourceConflicts.length,
      invalid_batches_or_observations: invalidBatches.length,
    },
    batch_summaries: batchSummaries, issues, invalid_batches: invalidBatches,
    schema_mismatches: schemaMismatches, duplicate_source_records: duplicateSourceRecords,
    duplicate_canonical_records: duplicateCanonicalRecords, cross_source_conflicts: crossSourceConflicts,
    rights_state: "withheld_pending_rights_review", publishable: false, side_effects: sideEffects,
  };
}
