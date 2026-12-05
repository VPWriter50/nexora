
- [Offline AWS Bitcoin row mapper](data-sources/aws-bitcoin-mapper.mjs) and [precision/provenance fixture tests](data-sources/aws-bitcoin-mapper.test.mjs). Like the Ethereum mapper, it excludes floating-point value/fee fields rather than fabricating exact satoshi amounts.

- [Fail-closed chain release preflight](data-sources/chain-release-gate.mjs) composes per-source permission checks, batch quality checks and observation-to-permission provenance matching. It is a pure local gate: it does not fetch, persist, publish or activate data. Run its tests with `node --test data-sources/chain-release-gate.test.mjs`.
