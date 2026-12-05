
- [Offline AWS Bitcoin row mapper](data-sources/aws-bitcoin-mapper.mjs) and [precision/provenance fixture tests](data-sources/aws-bitcoin-mapper.test.mjs). Like the Ethereum mapper, it excludes floating-point value/fee fields rather than fabricating exact satoshi amounts.

- [Fail-closed chain release preflight](data-sources/chain-release-gate.mjs) composes per-source permission checks, batch quality checks and observation-to-permission provenance matching. It is a pure local gate: it does not fetch, persist, publish or activate data. Run its tests with `node --test data-sources/chain-release-gate.test.mjs`.
- [Offline fixture pipeline](data-sources/offline-fixture-pipeline.mjs) validates synthetic/local BTC and ETH rows using the existing mappers and batch checks. It reports rejected rows and always withholds publication pending source-rights approval. Synthetic sample: [Bitcoin block fixture](data-sources/fixtures/aws-bitcoin-block.synthetic.json). Run with `node --test data-sources/offline-fixture-pipeline.test.mjs`.

## Offline dataset reconciliation

- [Offline dataset reconciliation](data-sources/offline-dataset-reconciliation.mjs) combines local fixture-pipeline batches into a deterministic audit summary. It detects malformed and duplicate batches, repeated source record IDs, canonical duplicates across sources, cross-source fact conflicts, and schema-version drift. It never repairs records, grants source rights, writes to a database, activates providers, or publishes data.
- Run focused tests with `node --test data-sources/offline-dataset-reconciliation.test.mjs`. Structural success is not release approval; source-rights approval and the separate release preflight remain mandatory.
