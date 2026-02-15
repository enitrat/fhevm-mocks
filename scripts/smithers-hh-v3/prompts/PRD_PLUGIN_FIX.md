# PRD: Plugin API Fix — `connection.fhevm` & Mock Auto-Setup

## IMPORTANT: Research-First Approach

This PRD describes the **intended outcome**, not the exact implementation. Phase
6 begins with a research step that must:

- Read the full Hardhat v3 plugin API, `@nomicfoundation/hardhat-ethers` source,
  and `@fhevm/mock-utils` to understand the best patterns
- Identify ALL legacy code, dead paths, and test-only infrastructure that should
  be deleted or moved into `src/`
- Propose the cleanest implementation — no legacy accommodations, no defensive
  "just in case" code
- The v3 plugin is **not live** — there are zero existing consumers. Every
  decision should optimize for correctness and simplicity, not backward compat.

## Problem Statement

The v3 plugin's consumer-facing API is broken. The README and docs promise:

```typescript
const { ethers, fhevm } = await network.connect();
```

This does not work. Three independent issues:

1. **`fhevm` is not on `NetworkConnection`** — it's only set on
   `HardhatRuntimeEnvironment` (`hre.fhevm`). The type extension at
   `src/type-extensions.ts` only augments `"hardhat/types/hre"`, and the
   `newConnection` hook does not inject `fhevm` onto the connection object.

2. **Mock infrastructure is not auto-deployed** — the encrypt → compute →
   decrypt pipeline requires ACL, FHEVMExecutor, InputVerifier, and HCULimit
   contracts to be deployed via `hardhat_setCode`, plus a `MockCoprocessor`
   registered via `setActiveMockCoprocessor()`. This only happens in E2E test
   helpers (`test/e2e/mock-fhevm-infrastructure.ts`), never automatically.

3. **`initializeCLIApi()` is a no-op** — the docs say tasks must call it
   before using fhevm. The implementation is `async initializeCLIApi() {}`.

A user who follows the README will hit errors at `encrypt()` time because no
mock coprocessor is registered and no infrastructure contracts are deployed.

## Reference Pattern: `@nomicfoundation/hardhat-ethers`

The `hardhat-ethers` v4 plugin (HH v3 compatible) is the canonical reference.

**Type extension** (`type-extensions.d.ts`):
```typescript
declare module "hardhat/types/network" {
  interface NetworkConnection<ChainTypeT extends ChainType | string = DefaultChainType> {
    ethers: HardhatEthers;
  }
}
```

**`newConnection` hook** (`network.js`):
```typescript
async newConnection(context, next) {
  const connection = await next(context);
  connection.ethers = await initializeEthers(
    connection.provider,
    connection.networkName,
    connection.networkConfig,
    context.artifacts,
  );
  return connection;
}
```

Key insight: hardhat-ethers v4 puts `ethers` on `NetworkConnection` ONLY — not
on HRE. That's the Hardhat v3 way. The fhevm plugin must follow suit.

## Target API

### Tests

```typescript
import { network } from "hardhat";

describe("MyContract", () => {
  it("works with FHE", async () => {
    const { ethers, fhevm } = await network.connect();
    const [alice] = await ethers.getSigners();

    const contract = await ethers.deployContract("MyContract", alice);
    await contract.waitForDeployment();
    const addr = await contract.getAddress();

    // Mock infrastructure is already deployed. MockCoprocessor is registered.
    await fhevm.assertCoprocessorInitialized(addr, "MyContract");

    const input = fhevm.createEncryptedInput(addr, alice.address);
    input.add8(42);
    const { handles, inputProof } = await input.encrypt();

    // ... compute and decrypt just works
  });
});
```

### Tasks

```typescript
import { network } from "hardhat";

task("my-task").setAction(async () => {
  const { ethers, fhevm } = await network.connect();
  // No initializeCLIApi() needed — everything is ready.
});
```

### No `hre.fhevm`

The v3 plugin is not live. There are no consumers. `hre.fhevm` is the wrong
pattern for Hardhat v3 — `connection.fhevm` is the correct one. Delete
`hre.fhevm` entirely:

- Remove `declare module "hardhat/types/hre"` from `src/type-extensions.ts`
- Remove `hre["fhevm"] = ...` from the HRE hook handler
- The HRE hook should still create `FhevmEnvironment` and store it in
  `fhevmContext` — it just shouldn't put it on `hre`
- The `newConnection` hook reads from `fhevmContext` and injects onto the
  connection

## Current Architecture (broken)

```
HRE "created" hook (hre.ts)
  └─ new FhevmEnvironment(hre)
  └─ hre["fhevm"] = externalFhevmApi     ← wrong: shouldn't be on hre
  └─ fhevmContext.fhevmEnv = fhevmEnv

Network "newConnection" hook (network.ts)
  └─ syncLatestProvider(connection)       ← only thing it does
  └─ return connection                    ← no fhevm, no auto-setup

Mock infrastructure
  └─ only in test/e2e/mock-fhevm-infrastructure.ts (250 lines)
  └─ constants hardcoded in test file, not in src/
  └─ never auto-invoked
```

## Target Architecture

```
HRE "created" hook (hre.ts)
  └─ new FhevmEnvironment(hre)
  └─ fhevmContext.fhevmEnv = fhevmEnv     ← store internally, not on hre

Network "newConnection" hook (network.ts)
  └─ syncLatestProvider(connection)
  └─ connection["fhevm"] = fhevmContext.fhevmEnv.externalFhevmApi
  └─ await ensureMockInfrastructure(connection.provider)
  └─ return connection

ensureMockInfrastructure (src/internal/mock-infrastructure.ts)
  └─ skip if not mock network
  └─ skip if correct bytecode already deployed (verify exact bytecode match)
  └─ deploy ACL, FHEVMExecutor, InputVerifier, HCULimit
  └─ initialize contracts
  └─ create and register MockCoprocessor
```

## Implementation Plan

### 6.1 Research & Cleanup Audit

Before writing any code, thoroughly audit the codebase to identify:

- Every place `hre.fhevm` or `hre["fhevm"]` is used (src + test) — all must
  change to `connection.fhevm`
- Every constant/address/threshold defined in test files that belongs in
  `src/internal/constants.ts`
- Every function in `test/e2e/mock-fhevm-infrastructure.ts` and
  `test/e2e/scenario-helpers.ts` that should move to `src/`
- Dead code paths: `initializeCLIApi()`, `handleEvmRevert` on public interface,
  any `withProviderConnection` fallback logic that only exists because fhevm
  wasn't on the connection
- Type-safety gaps: places using `unknown`, `as` casts, or runtime checks that
  could be replaced by proper typing

Produce a migration checklist before implementing.

### 6.2 Move Infrastructure to `src/`

**A. Consolidate constants in `src/internal/constants.ts`:**

The v2 plugin defines all network addresses, thresholds, and package metadata
in `src/internal/constants.ts`. The v3 plugin should do the same. Currently
these are scattered in test files:

```
LOCAL_ACL_ADDRESS           → "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D"
LOCAL_COPROCESSOR_ADDRESS   → "0xe3a9105a3a932253A70F126eb1E3b589C643dD24"
LOCAL_CHAIN_ID              → 31337
GATEWAY_CHAIN_ID            → 10901
INPUT_VERIFICATION_ADDRESS  → "0x812b06e1CDCE800494b79fFE4f925A504a9A9810"
INPUT_VERIFIER_THRESHOLD    → 1
KMS_THRESHOLD               → 1
PRIVATE_KEY_KMS_SIGNER      → (from v2 constants)
PRIVATE_KEY_COPROCESSOR_SIGNER → (from v2 constants)
```

Reference: `packages/hardhat-plugin/src/internal/constants.ts` for the complete
v2 constant set. Evaluate which are still needed for v3 and port them. Don't
blindly copy — some may be dead (Phase 5 removed 14 dead constants).

**B. Create `src/internal/mock-infrastructure.ts`:**

Extract the core deployment logic from
`test/e2e/mock-fhevm-infrastructure.ts` into `src/`. This module should:

1. Load contract artifacts from `@fhevm/host-contracts` (lazy import)
2. Deploy contracts via `hardhat_setCode` at the canonical addresses
3. Initialize InputVerifier storage and proxy
4. Create `MockCoprocessor` from `@fhevm/mock-utils`
5. Register via `setActiveMockCoprocessor()`

The function signature should accept a typed provider (not `unknown`), and
use the constants from `src/internal/constants.ts`.

**C. Delete `test/e2e/mock-fhevm-infrastructure.ts`:**

After extraction, this file should be entirely deleted. All tests should
exercise the auto-setup path. If any test needs the coprocessor reference
directly, it can call `getActiveMockCoprocessor()`.

**D. Add `@fhevm/host-contracts` as a dependency:**

Required for contract artifacts. Since the plugin is itself a devDependency
for users, the transitive cost is acceptable.

### 6.3 Implement `connection.fhevm`

**A. Replace type extension:**

In `src/type-extensions.ts`, replace the HRE augmentation with a
NetworkConnection augmentation:

```typescript
import "hardhat/types/network";

declare module "hardhat/types/network" {
  interface NetworkConnection<
    ChainTypeT extends ChainType | string = DefaultChainType,
  > {
    fhevm: HardhatFhevmRuntimeEnvironment;
  }
}
```

Delete the `"hardhat/types/hre"` augmentation entirely.

**B. Update HRE hook (`hre.ts`):**

- Keep creating `FhevmEnvironment` and storing in `fhevmContext`
- Remove `hre["fhevm"] = ...` line

**C. Update network hook (`network.ts`):**

```typescript
const newConnection = async (context, next) => {
  const networkConnection = await next(context);
  syncLatestProvider(networkConnection);

  // Inject fhevm (same pattern as hardhat-ethers injects ethers)
  const fhevmEnv = fhevmContext.fhevmEnv;
  if (fhevmEnv === undefined) {
    throw new HardhatFhevmError("FhevmEnvironment not initialized");
  }
  networkConnection["fhevm"] = fhevmEnv.externalFhevmApi;

  // Auto-deploy mock infrastructure for local networks
  await ensureMockInfrastructure(networkConnection.provider);

  return networkConnection;
};
```

Note: `fhevmEnv` being undefined is a programming error (HRE hook didn't run),
not a runtime condition. Throw, don't silently skip.

**D. Remove `hre.fhevm` from all test files:**

Every E2E test that accesses `hardhatRuntimeEnvironment["fhevm"]` must switch
to `networkConnection["fhevm"]` or destructure from the connection.

### 6.4 Idempotent Auto-Setup with Bytecode Verification

The auto-setup must verify the **exact deployed bytecode**, not just "some code
exists at that address." Another plugin or manual deployment could have placed
different code at those addresses.

```typescript
async function isCorrectBytecodeDeployed(
  provider: EthereumProvider,
  address: string,
  expectedBytecode: string,
): Promise<boolean> {
  const code = await provider.request({
    method: "eth_getCode",
    params: [address, "latest"],
  });
  return code === expectedBytecode;
}
```

Check all 4 contracts. If any mismatch, re-deploy all (the contracts are
interdependent).

Mock network detection should use `hardhat_metadata` RPC — only available in
Hardhat's in-process and node modes. On real networks, the setup is skipped
entirely and the plugin acts as a passthrough to the real relayer.

### 6.5 Clean Up Dead Code

**Delete or replace:**

- `initializeCLIApi()` — remove from `HardhatFhevmRuntimeEnvironment`
  interface and implementation. Not live, no consumers.
- `hre.fhevm` type extension — replaced by `connection.fhevm`
- `withProviderConnection()` fallback logic — if `fhevm` is on the connection,
  the provider is always available via the connection. No need for a global
  "latest provider" cache that falls back to creating temporary connections.
- `getLatestProvider()` / `setLatestProvider()` / `clearLatestProvider()` —
  evaluate if still needed. The provider is on the connection now.
- Task actions that call `initializeCLIApi()` — remove the call.
- `handleEvmRevert` on the public interface — already identified in Phase 5
  audit, must be internal only.

**Evaluate and simplify:**

- `FhevmEnvironment` constructor — with auto-setup, some of the lazy
  initialization paths may be unnecessary. Simplify.
- Provider tracking — `provider-context.ts` maintains a module-level "latest
  provider" singleton. With `fhevm` on the connection (which has a provider),
  this module may be entirely eliminable. The `onRequest` hook already receives
  the `networkConnection` argument.

### 6.6 Update All Tests

**E2E tests:**
- Remove all `setupMockInfrastructure()` calls
- Change `hardhatRuntimeEnvironment["fhevm"]` → `networkConnection["fhevm"]`
- Get signers from `networkConnection["ethers"].getSigners()`
- Get coprocessor from `getActiveMockCoprocessor()` (for direct handle queries)
- The `withE2EFixtureNetworkConnection` pattern should pass only
  `networkConnection` to callbacks, not `{ hardhatRuntimeEnvironment, networkConnection }`

**Unit tests:**
- Update any mocks that set `hre.fhevm`
- Update tests for the HRE hook (it no longer sets `hre["fhevm"]`)
- Add tests for the new `newConnection` behavior (injects fhevm, calls auto-setup)
- Add tests for `ensureMockInfrastructure` (idempotency, bytecode verification,
  mock detection)

### 6.7 Update README and Docs

- README: fix `ZamaConfig` → `ZamaEthereumConfig`, verify test example works
- `docs/04-custom-tasks.md`: remove `initializeCLIApi()` requirement entirely
- All docs: verify `const { ethers, fhevm } = await network.connect()` works
- Add note: mock infrastructure auto-deployed in Hardhat mode
- Remove any mention of `hre.fhevm`

## Design Principles

1. **No backward compat.** The v3 plugin has zero live consumers. Make the
   right decisions, not the safe ones. Delete the wrong thing, don't keep both.

2. **Types over runtime checks.** If `fhevmContext.fhevmEnv` can be undefined,
   the type should reflect that. If it can't be undefined after initialization,
   use `assert` at the boundary and strong types downstream.

3. **Constants in src/, not tests.** Every address, threshold, private key,
   and package version that the plugin needs belongs in
   `src/internal/constants.ts`. Tests import from src.

4. **Plugin does the work, not the user.** Mock infrastructure deployment,
   coprocessor creation, provider tracking — all internal. The user calls
   `network.connect()` and gets a working `fhevm` object.

5. **Delete, don't deprecate.** `initializeCLIApi()`, `hre.fhevm`, manual
   setup helpers — delete them. Don't add `@deprecated` to code that's never
   been published.

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Auto-setup adds ~200ms to first connection | Low — one-time, mock mode only | Bytecode check skips if already deployed |
| `@fhevm/host-contracts` added as dependency | Low — plugin is devDep anyway | Lazy-import with clear error if missing |
| Multiple connections racing to deploy | Medium | Module-level mutex on deployment |
| Real network triggers mock setup | Critical | `hardhat_metadata` RPC check — only exists in Hardhat runtime |
| Removing `hre.fhevm` breaks task actions | None — not live | Update all task actions to use connection |
| Wrong bytecode at canonical addresses | Medium | Verify exact bytecode, not just existence |
