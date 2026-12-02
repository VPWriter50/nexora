const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const WORD_RE = /^0x[a-fA-F0-9]{64}$/;
export const EIP1967_SLOTS = Object.freeze({
  implementation: "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc",
  beacon: "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50",
  admin: "0xb53127684a568b3173ae13b9f8a6016e019000000000000000000000000000000",
});
const CLONE_PREFIX = "363d3d373d3d3d363d73";
const CLONE_SUFFIX = "5af43d82803e903d91602b57fd5bf3";

function addressFromWord(value) {
  if (typeof value !== "string" || !WORD_RE.test(value)) return null;
  const address = "0x" + value.slice(-40);
  return /^0x0{40}$/i.test(address) ? null : address;
}

/**
 * Inspect EIP-1167 runtime bytecode and EIP-1967 storage slot values.
 * Storage values must come from a trusted eth_getStorageAt response for the
 * same chain/address; this pure helper performs no network requests.
 */
export function analyzeProxySignals({ runtimeBytecode, implementationSlot, beaconSlot, adminSlot } = {}) {
  const result = {
    is_proxy_candidate: false,
    proxy_standards: [],
    implementation_address: null,
    beacon_address: null,
    admin_address: null,
    signals: [],
    limitations: [],
  };

  if (typeof runtimeBytecode === "string" && /^0x(?:[a-fA-F0-9]{2})*$/.test(runtimeBytecode)) {
    const code = runtimeBytecode.slice(2).toLowerCase();
    if (code.length === 90 && code.startsWith(CLONE_PREFIX) && code.endsWith(CLONE_SUFFIX)) {
      const target = "0x" + code.slice(CLONE_PREFIX.length, CLONE_PREFIX.length + 40);
      if (!/^0x0{40}$/i.test(target)) {
        result.is_proxy_candidate = true;
        result.proxy_standards.push("EIP-1167");
        result.implementation_address = target;
        result.signals.push("Runtime bytecode matches the canonical 45-byte EIP-1167 minimal proxy pattern.");
      }
    }
  }

  const implementation = addressFromWord(implementationSlot);
  if (implementation) {
    result.is_proxy_candidate = true;
    result.proxy_standards.push("EIP-1967");
    result.implementation_address = implementation;
    result.signals.push("EIP-1967 implementation storage slot contains a non-zero address.");
  }
  const beacon = addressFromWord(beaconSlot);
  if (beacon) {
    result.is_proxy_candidate = true;
    if (!result.proxy_standards.includes("EIP-1967")) result.proxy_standards.push("EIP-1967");
    result.beacon_address = beacon;
    result.signals.push("EIP-1967 beacon storage slot contains a non-zero address.");
    result.limitations.push("Beacon implementation resolution requires calling implementation() on the beacon contract; that call is not performed by this check.");
  }
  const admin = addressFromWord(adminSlot);
  if (admin) {
    result.admin_address = admin;
    result.signals.push("EIP-1967 admin storage slot contains a non-zero address.");
  }

  if (!result.is_proxy_candidate) {
    result.limitations.push("No canonical EIP-1167 or non-zero EIP-1967 implementation/beacon slot was detected. Other proxy patterns may still exist.");
  }
  result.limitations.push("This is standards-based signal detection, not proof that every execution path delegates to the reported implementation.");
  return result;
}
