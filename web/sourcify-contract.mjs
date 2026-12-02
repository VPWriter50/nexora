const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const CHAIN_RE = /^\\d{1,20}$/;

/**
 * Normalize a single Sourcify API v2 contract response.
 * This is intentionally a pure adapter: callers must perform one on-demand
 * lookup per user-requested chain/address and respect Sourcify fair-use rules.
 */
export function normalizeSourcifyContractResponse(response, { chainId, address } = {}) {
  if (!CHAIN_RE.test(String(chainId ?? ""))) throw new Error("A numeric EVM chain ID is required");
  if (!ADDRESS_RE.test(String(address ?? ""))) throw new Error("A valid 20-byte contract address is required");
  if (!response || typeof response !== "object" || Array.isArray(response)) {
    throw new Error("Sourcify contract response must be an object");
  }
  if (String(response.chainId) !== String(chainId) ||
      String(response.address ?? "").toLowerCase() !== String(address).toLowerCase()) {
    throw new Error("Sourcify response identity does not match the requested chain and address");
  }
  const matchValues = new Set(["exact_match", "match"]);
  if (!matchValues.has(response.match) || !matchValues.has(response.runtimeMatch)) {
    return {
      status: "not_verified",
      chain_id: String(chainId),
      address: String(address),
      sourcify_match: response.match ?? null,
      runtime_match: response.runtimeMatch ?? null,
      creation_match: response.creationMatch ?? null,
      verified_at: response.verifiedAt ?? null,
      source_url: `https://sourcify.dev/server/v2/contract/${chainId}/${address}`,
      note: "Sourcify did not report a verified runtime match. Compiler exposure was not assessed.",
    };
  }

  const compilation = response.compilation && typeof response.compilation === "object" ? response.compilation : {};
  const settings = compilation.compilerSettings && typeof compilation.compilerSettings === "object"
    ? compilation.compilerSettings
    : response.metadata?.settings && typeof response.metadata.settings === "object"
      ? response.metadata.settings
      : {};
  const optimizer = settings.optimizer && typeof settings.optimizer === "object" ? settings.optimizer : {};
  const details = optimizer.details && typeof optimizer.details === "object" ? optimizer.details : {};
  const normalizedCompiler = String(compilation.compiler ?? "").toLowerCase();
  const language = String(compilation.language ?? response.metadata?.language ?? "").toLowerCase();
  const version = String(compilation.compilerVersion ?? "").replace(/^v/, "").split("+")[0];

  return {
    status: language === "solidity" && normalizedCompiler === "solc" ? "verified_solidity" : "verified_other_language",
    chain_id: String(chainId),
    address: String(address),
    contract_name: typeof compilation.name === "string" ? compilation.name.slice(0, 240) : null,
    fully_qualified_name: typeof compilation.fullyQualifiedName === "string" ? compilation.fullyQualifiedName.slice(0, 500) : null,
    compiler: normalizedCompiler || null,
    language: language || null,
    version,
    verified: true,
    evidence_url: `https://sourcify.dev/server/v2/contract/${chainId}/${address}`,
    sourcify_match: response.match,
    runtime_match: response.runtimeMatch,
    creation_match: response.creationMatch ?? null,
    verified_at: response.verifiedAt ?? null,
    optimizer: typeof optimizer.enabled === "boolean" ? optimizer.enabled : undefined,
    yulOptimizer: typeof details.yul === "boolean" ? details.yul : undefined,
    viaIR: typeof settings.viaIR === "boolean" ? settings.viaIR : undefined,
    evmVersion: typeof settings.evmVersion === "string" ? settings.evmVersion : undefined,
    metadata: response.metadata && typeof response.metadata === "object" ? response.metadata : null,
    compiler_settings: settings,
    note: "Sourcify source and bytecode verification is evidence of a compilation match, not proof that any compiler bug is triggered by this contract.",
  };
}
