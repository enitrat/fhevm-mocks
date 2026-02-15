# Hardhat v3 Plugin Migration Specification

## Overview

This document specifies the migration from `@fhevm/hardhat-plugin` (Hardhat v2) to
`@fhevm/hardhat-plugin-v3` (Hardhat v3). The v3 plugin provides the same `hre.fhevm`
API surface so user code (tests, scripts) requires minimal changes.

**Migration Status:** A v3 scaffold already exists at `packages/hardhat-plugin-v3/`.
The core plugin migration is complete. This spec documents the full API mapping,
architecture differences, and remaining work.

---

## 1. Hardhat v3 Plugin Architecture

### 1.1 HardhatPlugin Interface

**Source:** `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts:26-89` ✓ VERIFIED

In v3, plugins are **declarative objects** implementing `HardhatPlugin`:

```typescript
export interface HardhatPlugin {
  id: string;                          // Unique plugin identifier
  npmPackage?: string | null;          // npm package name
  dependencies?: () => Array<Promise<{ default: HardhatPlugin }>>;
  hookHandlers?: HookHandlerCategoryFactories;
  globalOptions?: GlobalOptionDefinition[];
  tasks?: TaskDefinition[];
}
```

Key differences from v2:
- **No imperative registration** — no `extendConfig()`, `extendEnvironment()`, `extendProvider()`
- **Lazy loading** — hook handler factories are async functions returning modules
- **Default export** — plugins export `default` as `HardhatPlugin`
- **Dependency DAG** — via `dependencies` function returning async imports

### 1.2 Hook System

**Source:** `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts:41-46` ✓ VERIFIED

```typescript
export interface HardhatHooks {
  config: ConfigHooks;           // Config extension, validation, resolution
  userInterruptions: UserInterruptionHooks;
  configurationVariables: ConfigurationVariableHooks;
  hre: HardhatRuntimeEnvironmentHooks;
  // network: NetworkHooks;      // Added via module augmentation by network-manager plugin
}
```

#### 1.2.1 Config Hooks (hooks.ts:51-96)

- `extendUserConfig(config, next)` — chain pattern, mutate and pass to next
- `validateUserConfig(config)` — returns validation error array
- `resolveUserConfig(userConfig, resolveConfigVar, next)` — resolve to HardhatConfig

#### 1.2.2 HRE Hook (hooks.ts:222-227)

```typescript
export interface HardhatRuntimeEnvironmentHooks {
  created: (context: HookContext, hre: HardhatRuntimeEnvironment) => Promise<void>;
}
```

The `created` hook fires once after HRE construction. Replaces v2's `extendEnvironment`.

#### 1.2.3 Network Hooks

**Source:** `hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts` ✓ VERIFIED

Added via module augmentation by the network-manager built-in plugin:

```typescript
export interface NetworkHooks {
  newConnection<ChainTypeT>(context, next): Promise<NetworkConnection<ChainTypeT>>;
  closeConnection<ChainTypeT>(context, connection, next): Promise<void>;
  onRequest<ChainTypeT>(context, connection, jsonRpcRequest, next): Promise<JsonRpcResponse>;
  onCoverageData(context, coverageData): Promise<void>;
  onGasMeasurement(context, gasMeasurement): void;
}
```

**Critical:** `onRequest` replaces v2's `ProviderWrapper.request()`. It operates on
`JsonRpcRequest`/`JsonRpcResponse` objects (not raw EIP-1193 arguments), and returns
`JsonRpcResponse` objects (not raw results).

### 1.3 Task System

**Source:** `hardhat/src/internal/core/config.ts:43-67` ✓ VERIFIED

```typescript
task(id: string | string[], description?: string): NewTaskDefinitionBuilder
overrideTask(id: string | string[]): TaskOverrideDefinitionBuilder
emptyTask(id: string | string[], description: string): EmptyTaskDefinitionBuilder
```

Key differences from v2:
- **Task IDs are arrays** for scoped tasks: `["fhevm", "user-decrypt"]` (v2 used `scope().task()`)
- **Actions are lazy** via `setAction(() => import("./path.js"))` returning `{ default: Function }`
- **Tasks are part of plugin object** in `tasks: TaskDefinition[]` array
- **Override actions receive `runSuper`** as 3rd parameter (same concept as v2)
- **No subtask concept** — scoped tasks use array IDs instead

### 1.4 Network Connection Model

**Source:** `hardhat/src/types/network.ts` ✓ VERIFIED

V3 has a fundamentally different network model:
- **NetworkManager** — `hre.network.connect()` creates `NetworkConnection` objects
- **Multiple connections** — v3 supports simultaneous network connections
- **No global provider** — each connection has its own `provider: EthereumProvider`
- **Connection lifecycle** — `newConnection` → `onRequest` → `closeConnection`

This replaces v2's single `hre.network.provider` and `extendProvider()`.

### 1.5 HRE Shape in v3

**Source:** `hardhat/src/types/hre.ts` ✓ VERIFIED

```typescript
export interface HardhatRuntimeEnvironment {
  readonly config: HardhatConfig;
  readonly userConfig: HardhatUserConfig;
  readonly globalOptions: GlobalOptions;
  readonly interruptions: UserInterruptionManager;
  readonly versions: { hardhat: string; edr: string };
  // Module augmented:
  // readonly hooks: HookManager;
  // readonly tasks: TaskManager;
  // readonly network: NetworkManager;    // from network-manager plugin
}
```

Notable removals from v2 HRE:
- No `hardhatArguments` (use `globalOptions`)
- No `network.provider` (use `network.connect()`)
- No `network.name` (part of `NetworkConnection`)
- No `ethers` on HRE (attached to `NetworkConnection` by hardhat-ethers v4)

### 1.6 Type Extensions

V3 uses the same module augmentation pattern but targets different module paths:

| v2 Module | v3 Module |
|-----------|-----------|
| `"hardhat/types/runtime"` | `"hardhat/types/hre"` |
| `"hardhat/types/config"` | `"hardhat/types/config"` (same) |
| N/A | `"hardhat/types/network"` (for `NetworkConnection`) |

**Reference:** `hardhat-ethers` type extension:
```typescript
declare module "hardhat/types/network" {
  interface NetworkConnection<ChainTypeT> {
    ethers: HardhatEthers;
  }
}
```

---

## 2. V2 Plugin Analysis

### 2.1 File Inventory

| File | Role | Lines |
|------|------|-------|
| `src/index.ts` | Entry point: `extendConfig`, `extendEnvironment`, `extendProvider` | 27 |
| `src/type-extensions.ts` | Augments `hardhat/types/runtime` with `fhevm` | 13 |
| `src/types.ts` | `HardhatFhevmRuntimeEnvironment` interface | 170 |
| `src/error.ts` | `HardhatFhevmError` extends `HardhatPluginError` | 9 |
| `src/task-names.ts` | Task name constants | 8 |
| `src/tasks/builtin-tasks.ts` | Overrides: TASK_TEST, TASK_CLEAN, compile subtasks, node subtasks | 149 |
| `src/tasks/fhevm.ts` | Custom tasks: user-decrypt, public-decrypt, check-compatibility, etc. | 341 |
| `src/internal/ConfigExtender.ts` | Config extender (currently no-op) | 3 |
| `src/internal/EnvironmentExtender.ts` | Creates `FhevmEnvironment`, sets `hre.fhevm` via `lazyObject` | 39 |
| `src/internal/ProviderExtender.ts` | Creates `FhevmProviderExtender` wrapping EIP-1193 provider | 21 |
| `src/internal/provider/FhevmProviderExtender.ts` | RPC method interception via `ProviderWrapper` | 402 |
| `src/internal/FhevmEnvironment.ts` | Core orchestrator: deploy, init, addresses, signers | 1095 |
| `src/internal/FhevmExternalAPI.ts` | Public API implementing `HardhatFhevmRuntimeEnvironment` | 439 |
| `src/internal/FhevmDebugger.ts` | Debug utilities | ~104 |
| `src/internal/FhevmEnvironmentPaths.ts` | Path management for cacheDir, solidity files | ~239 |
| `src/internal/constants.ts` | Hardcoded addresses, versions, config | ~91 |
| `src/internal/error.ts` | `assertHHFhevm()` helper | 7 |
| `src/internal/types.ts` | Internal type definitions | ~20 |
| `src/internal/deploy/*` | Contract deployment/setup code | ~400 |
| `src/internal/errors/*` | FHEVM contract error parsing | ~200 |
| `src/internal/utils/*` | Utility helpers | ~250 |

**Total: ~3600 lines**

### 2.2 V2 API Usage Summary

| API | Import Path | Usage |
|-----|-------------|-------|
| `extendConfig(fn)` | `hardhat/config` | Registers config modifier (currently no-op) |
| `extendEnvironment(fn)` | `hardhat/config` | Registers HRE modifier (creates FhevmEnvironment) |
| `extendProvider(fn)` | `hardhat/config` | Wraps provider with FhevmProviderExtender |
| `lazyObject(fn)` | `hardhat/plugins` | Defers FhevmEnvironment + API creation |
| `HardhatPluginError` | `hardhat/plugins` | Base class for HardhatFhevmError |
| `ProviderWrapper` | `hardhat/plugins` | Base class for FhevmProviderExtender |
| `task()` / `subtask()` | `hardhat/config` | Register task overrides and custom tasks |
| `scope()` | `hardhat/config` | Create "fhevm" scope for CLI commands |
| `ConfigExtender` type | `hardhat/types` | Type for config extension function |
| `EnvironmentExtender` type | `hardhat/types` | Type for environment extension function |
| `ProviderExtender` type | `hardhat/types` | Type for provider extension function |
| `TASK_TEST` etc. | `hardhat/builtin-tasks/task-names` | Built-in task name constants |

### 2.3 RPC Methods Intercepted by V2 Provider

✓ VERIFIED in `FhevmProviderExtender.request()` (lines 38-65):

| Method | Handler | Purpose |
|--------|---------|---------|
| `eth_estimateGas` | `_handleEthEstimateGas` | 120% gas increase |
| `eth_sendTransaction` | `_handleEthSendTransaction` | Error decoration |
| `evm_revert` | `_handleEvmRevert` | Mock coprocessor state sync |
| `fhevm_relayer_metadata` | `_handleFhevmRelayerMetadata` | Return mock metadata |
| `fhevm_relayer_v1_user_decrypt` | `_handleFhevmRelayerV1UserDecrypt` | Mock user decrypt |
| `fhevm_relayer_v1_public_decrypt` | `_handleFhevmRelayerV1PublicDecrypt` | Mock public decrypt |
| `fhevm_relayer_v1_input_proof` | `_handleFhevmRelayerV1InputProof` | Mock input proof generation |
| `fhevm_get_clear_text` | `_handleFhevmGetClearText` | Query clear text from mock DB |

---

## 3. Complete API Mapping: V2 → V3

### 3.1 Plugin Entry Point

| V2 | V3 | Complexity |
|----|----|-----------|
| Side-effect import with `extendConfig/Environment/Provider` | Default export of `HardhatPlugin` object | Trivial |
| `import "@nomicfoundation/hardhat-ethers"` | `dependencies: () => [import("@nomicfoundation/hardhat-ethers")]` | Trivial |
| `import "./tasks/..."` side-effects | `tasks: TaskDefinition[]` in plugin object | Trivial |
| `import "./type-extensions"` side-effect | `import "./type-extensions.js"` side-effect (same) | Trivial |

### 3.2 Config Extension

| V2 | V3 | Complexity |
|----|----|-----------|
| `extendConfig(configExtender)` | `hookHandlers.config` → `extendUserConfig` hook | Low |
| `ConfigExtender` callback | `ConfigHooks["extendUserConfig"]` | Low |
| N/A | `validateUserConfig` (new validation step) | N/A |
| N/A | `resolveUserConfig` (new resolution step) | N/A |

### 3.3 Environment Extension

| V2 | V3 | Complexity |
|----|----|-----------|
| `extendEnvironment(envExtender)` | `hookHandlers.hre` → `created` hook | Low |
| `lazyObject(() => new FhevmEnv(hre))` | Direct instantiation in `created` hook | Low |
| `hre.fhevm = lazyObject(...)` | `hre["fhevm"] = api` (bracket notation) | Trivial |
| Module-level `fhevmContext` singleton | Same pattern (module singleton) | Trivial |

### 3.4 Provider Extension / RPC Interception

| V2 | V3 | Complexity |
|----|----|-----------|
| `extendProvider(fn)` returning `ProviderWrapper` | `hookHandlers.network` → `newConnection` + `onRequest` | **High** |
| `ProviderWrapper` subclass with `request()` | `onRequest` hook handler (no class) | **High** |
| `request(args: RequestArguments)` returning raw result | `onRequest(ctx, conn, jsonRpcReq, next)` returning `JsonRpcResponse` | **High** |
| `args.method` + `args.params` | `jsonRpcRequest.method` + `jsonRpcRequest.params` | Low |
| `this._wrappedProvider.request(args)` | `next(context, networkConnection, jsonRpcRequest)` | Low |
| Single provider per HRE | Multiple network connections (must track per-connection state) | **Medium** |

### 3.5 Task Migration

| V2 | V3 | Complexity |
|----|----|-----------|
| `task(TASK_TEST, async (args, hre, runSuper) => {...})` | `overrideTask("test").setAction(...).build()` | Low |
| `scope("fhevm", desc)` | `emptyTask(["fhevm"], desc).build()` | Trivial |
| `fhevmScope.task("user-decrypt").addParam(...)` | `task(["fhevm", "user-decrypt"]).addOption({...})` | Low |
| `fhevmScope.subtask("install-solidity")` | `task(["fhevm", "install-solidity"])` (no subtask concept) | Low |
| `.addParam("type", desc)` | `.addOption({ name: "type", description: desc, type: STRING_WITHOUT_DEFAULT })` | Low |
| `.addFlag("ignoreCache", desc)` | `.addFlag({ name: "ignoreCache", description: desc })` | Trivial |
| Inline action | `setAction(() => import("./actions/file.js"))` (lazy module) | Low |

### 3.6 Error Handling

| V2 | V3 | Complexity |
|----|----|-----------|
| `import { HardhatPluginError } from "hardhat/plugins"` | `import { HardhatPluginError } from "@nomicfoundation/hardhat-errors"` | Trivial |
| `new HardhatPluginError(pluginName, msg, parent)` | `new HardhatPluginError(pluginId, msg, parent)` (same) | Trivial |
| `ProviderError` from `hardhat/internal/core/providers/errors` | `ProviderRpcError` interface from `hardhat/types/providers` | Low |

### 3.7 Module Augmentation

| V2 | V3 | Complexity |
|----|----|-----------|
| `declare module "hardhat/types/runtime"` | `declare module "hardhat/types/hre"` | Trivial |
| Extends `HardhatRuntimeEnvironment` | Same interface name | Trivial |
| N/A | Can extend `NetworkConnection` in `"hardhat/types/network"` | N/A |

---

## 4. V3 Migration Status

### 4.1 Completed ✓ VERIFIED

| Component | V3 File | Status |
|-----------|---------|--------|
| Plugin entry point | `src/index.ts` | ✅ Declarative `HardhatPlugin` with hooks, tasks, dependencies |
| Type extensions | `src/type-extensions.ts` | ✅ `"hardhat/types/hre"` augmentation |
| Config hooks | `src/internal/hook-handlers/config.ts` | ✅ Pass-through (no-op, matches v2) |
| HRE hook | `src/internal/hook-handlers/hre.ts` | ✅ Creates FhevmEnvironment, sets `hre.fhevm` |
| Network hooks | `src/internal/hook-handlers/network.ts` | ✅ All 8 RPC methods intercepted |
| Task definitions | `src/internal/tasks/index.ts` | ✅ All 7 tasks defined with array IDs |
| Task actions | `src/internal/tasks/actions/*.ts` | ✅ 7 action modules |
| Error class | `src/error.ts` | ✅ Uses `@nomicfoundation/hardhat-errors` |
| FhevmEnvironment | `src/internal/FhevmEnvironment.ts` | ✅ Rewritten for v3 (mock-only, ~686 lines) |
| Provider context | `src/internal/provider-context.ts` | ✅ Module-level provider tracking |
| Mock coprocessor context | `src/internal/mock-coprocessor-context.ts` | ✅ Module-level coprocessor tracking |
| Constants | `src/internal/constants.ts` | ✅ Ported from v2 |
| Task names | `src/task-names.ts` | ✅ Same as v2 |
| Types | `src/types.ts` | ✅ v3-specific type definitions |
| Package.json | `package.json` | ✅ ESM, `hardhat ^3.0.0`, minimal deps |
| Unit tests | `test/**/*.test.ts` | ✅ Hook handlers, task actions, error, etc. |
| E2E tests | `test/e2e/*.test.ts` | ✅ APlusB, counters, ACL, operators, init check |

### 4.2 Architecture Differences (V2 → V3 FhevmEnvironment)

The v3 `FhevmEnvironment` is a **complete rewrite** that is significantly simpler than v2:

| Aspect | V2 | V3 |
|--------|----|----|
| Size | ~1095 lines | ~686 lines |
| Deploy logic | Full deploy pipeline with signers, contracts, addresses | No deployment (mock coprocessor setup via context) |
| Provider model | `FhevmMockProvider` abstraction | Direct `getLatestProvider()` / `network.connect()` |
| Instance model | `FhevmInstance` from `@zama-fhe/relayer-sdk` | No relayer SDK (mock-only) |
| API class | Separate `FhevmExternalAPI` class | Inline `externalFhevmApi` object in constructor |
| Decrypt | Via relayer SDK instance | Via `MockCoprocessor.queryHandlesBytes32AsHex()` |
| Network support | Mock + Sepolia + Mainnet + Anvil | Mock only (`isMock: true`) |

### 4.3 Not Migrated / Intentionally Excluded

| V2 Component | V3 Status | Reason |
|-------------|-----------|--------|
| `TASK_TEST` override (deploy before test) | ❌ Not needed | Mock coprocessor setup handled via network hooks |
| `TASK_CLEAN` override (rm cacheDir) | ❌ Not needed | No cacheDir concept in v3 |
| `TASK_COMPILE_*` overrides | ❌ Not needed | V3 compilation system differs |
| `TASK_NODE_*` overrides | ❌ Not needed | Node support via hooks |
| `FhevmEnvironmentPaths` | ❌ Excluded | No cache dir management |
| `FhevmDebugger` | ⚠️ Stub | Only stubbed in v3 |
| `@zama-fhe/relayer-sdk` integration | ❌ Excluded | V3 is mock-only |
| `deploy/` (setup, addresses, contracts) | ❌ Excluded | No contract deployment in v3 |
| `errors/FhevmContractError*` | ⚠️ Partial | `tryParseFhevmError` returns undefined |
| `utils/solidityCoverage` | ❌ Excluded | No coverage integration yet |

---

## 5. Dependency Changes

### 5.1 Package.json Comparison

**dependencies:**

| V2 | V3 | Notes |
|----|----|-------|
| `@fhevm/host-contracts` | ❌ Removed | No contract deployment |
| `debug` | ❌ Removed | Not used |
| `picocolors` | ❌ Removed | Not used |
| `dotenv` | ❌ Removed | Not used |
| `resolve` | ❌ Removed | Not used |
| N/A | `@nomicfoundation/hardhat-errors` | ✅ Added |

**peerDependencies:**

| V2 | V3 | Notes |
|----|----|-------|
| `hardhat ^2.0.0` | `hardhat ^3.0.0` | Major version bump |
| `@nomicfoundation/hardhat-ethers ^3.1.3` | `@nomicfoundation/hardhat-ethers ^4.0.0` | v4 for HH v3 |
| `ethers ^6.16.0` | `ethers ^6.16.0` | Same |
| `@fhevm/mock-utils 0.4.0` | `@fhevm/mock-utils 0.4.0` | Same |
| `@fhevm/solidity ^0.10.0` | ❌ Removed | Not needed |
| `@zama-fhe/relayer-sdk 0.4.0` | ❌ Removed | Not needed (mock-only) |
| `encrypted-types ^0.0.4` | ❌ Removed | Not needed |

**devDependencies:**

| V2 | V3 | Notes |
|----|----|-------|
| `@nomicfoundation/hardhat-chai-matchers` | ❌ Removed | Tests use node:test + assert |
| `chai` / `chai-as-promised` | ❌ Removed | Tests use node assert |
| `ts-node` | ❌ Removed | Node 24 runs TS natively |
| `solidity-coverage` | ❌ Removed | Not supported yet |
| `hardhat ^2.x` | `hardhat ^3.0.0` | ✅ Updated |

---

## 6. Breaking Changes

### 6.1 Plugin Registration (Impact: HIGH)

V2:
```typescript
import "@fhevm/hardhat-plugin";
```

V3:
```typescript
import { defineConfig } from "hardhat/config";
import fhevmPlugin from "@fhevm/hardhat-plugin-v3";

export default defineConfig({
  plugins: [fhevmPlugin],
});
```

### 6.2 Network Model (Impact: HIGH)

V2: `hre.network.provider` is a single global provider.
V3: `hre.network.connect()` returns a `NetworkConnection` with its own provider.

### 6.3 Ethers Access (Impact: HIGH)

V2: `hre.ethers` is a global object on HRE.
V3: `connection.ethers` is per-connection (attached by hardhat-ethers v4).

### 6.4 Response Format (Impact: HIGH for internal code)

V2 `ProviderWrapper.request()`: returns raw result values.
V3 `onRequest()`: returns `{ jsonrpc: "2.0", id, result }` objects.

### 6.5 Module Augmentation Path (Impact: LOW)

V2: `"hardhat/types/runtime"` → V3: `"hardhat/types/hre"`

### 6.6 Error Import Path (Impact: LOW)

V2: `hardhat/plugins` → V3: `@nomicfoundation/hardhat-errors`

### 6.7 ESM vs CJS (Impact: MEDIUM)

V2: CommonJS → V3: ESM with `.js` extensions required

---

## 7. Risk Assessment

### 7.1 High Risk

| Area | Risk | Mitigation |
|------|------|------------|
| Network hook model | RPC interception returns `JsonRpcResponse` objects. Incorrect wrapping causes silent failures. | ✅ Mitigated — comprehensive E2E tests with decrypt assertions implemented |
| Provider access | Multi-connection model means no guaranteed single provider. | ✅ Mitigated — `provider-context.ts` tracking + `withProviderConnection()` fallback |
| Missing task overrides | V2's `TASK_TEST` deploys FHEVM contracts before tests. V3 handles this via mock coprocessor context. | ✅ Mitigated — E2E tests validate full flow works |

### 7.2 Medium Risk

| Area | Risk | Mitigation |
|------|------|------------|
| Compilation hooks | V2 overrides `TASK_COMPILE_GET_REMAPPINGS`. V3 has different compilation. | Users must configure remappings in hardhat.config.ts |
| Live network support | V3 is mock-only. No relayer SDK integration. | Acceptable for current phase. Can be added later. |
| `handleEvmRevert` | Must sync mock coprocessor state with EVM snapshot/revert. | Implemented in network.ts but needs E2E validation |

### 7.3 Low Risk

| Area | Risk | Mitigation |
|------|------|------------|
| Type extensions | Path change `runtime` → `hre` | ✅ Already correct |
| Error handling | Error class migration | ✅ Same constructor signature |
| Task definitions | V3 task builder API | ✅ All 7 tasks implemented |

---

## 8. V3 Plugin File Inventory

### 8.1 Source Files (22 files)

| File | Lines | Role |
|------|-------|------|
| `src/index.ts` | 21 | Plugin entry: HardhatPlugin object |
| `src/type-extensions.ts` | 9 | Module augmentation for HRE |
| `src/types.ts` | 199 | Public API types |
| `src/error.ts` | 9 | HardhatFhevmError class |
| `src/task-names.ts` | 8 | Task scope/name constants |
| `src/internal/hook-handlers/config.ts` | 29 | Config hooks (pass-through) |
| `src/internal/hook-handlers/hre.ts` | 107 | HRE created hook |
| `src/internal/hook-handlers/network.ts` | 794 | Network hooks (RPC interception) |
| `src/internal/FhevmEnvironment.ts` | 686 | Core FhevmEnvironment + API |
| `src/internal/provider-context.ts` | 31 | Module-level provider tracking |
| `src/internal/mock-coprocessor-context.ts` | 21 | Module-level coprocessor tracking |
| `src/internal/constants.ts` | 94 | Configuration constants |
| `src/internal/error.ts` | 7 | assertHHFhevm utility |
| `src/internal/tasks/index.ts` | 109 | Task definitions array |
| `src/internal/tasks/actions/setup.ts` | — | Setup task action |
| `src/internal/tasks/actions/install-solidity.ts` | — | Install solidity action |
| `src/internal/tasks/actions/user-decrypt.ts` | — | User decrypt action |
| `src/internal/tasks/actions/public-decrypt.ts` | — | Public decrypt action |
| `src/internal/tasks/actions/check-fhevm-compatibility.ts` | — | Compatibility check action |
| `src/internal/tasks/actions/resolve-fhevm-config.ts` | — | Resolve config action |
| `src/internal/tasks/actions/initialize-cli-api.ts` | — | CLI API init action |
| `src/internal/tasks/actions/task-options.ts` | — | Task option helpers |

### 8.2 Test Files

| Category | Files | Description |
|----------|-------|-------------|
| Unit tests | `test/*.test.ts`, `test/internal/**/*.test.ts` | Hook handlers, tasks, error, constants |
| E2E tests | `test/e2e/*.test.ts` | APlusB, counters, ACL, operators, init check |
| E2E infrastructure | `test/e2e/*.ts` (non-test) | Scenario helpers, fixtures, type guards |
| E2E contracts | `test/e2e/fixture-project/` | Hardhat config, artifacts, Solidity contracts |

---

## 9. Reference: Canonical V3 Plugin Pattern

From `hardhat-ethers` (the simplest real v3 plugin):

```typescript
// src/index.ts
import "./type-extensions.js";
import type { HardhatPlugin } from "hardhat/types/plugins";

const plugin: HardhatPlugin = {
  id: "hardhat-ethers",
  npmPackage: "@nomicfoundation/hardhat-ethers",
  hookHandlers: {
    network: () => import("./internal/hook-handlers/network.js"),
  },
};
export default plugin;

// src/internal/hook-handlers/network.ts
export default async (): Promise<Partial<NetworkHooks>> => ({
  async newConnection<ChainTypeT extends ChainType | string>(
    context: HookContext,
    next: (nextContext: HookContext) => Promise<NetworkConnection<ChainTypeT>>,
  ) {
    const connection = await next(context);
    connection.ethers = await initializeEthers(/* ... */);
    return connection;
  },
});

// src/type-extensions.ts
declare module "hardhat/types/network" {
  interface NetworkConnection<ChainTypeT> {
    ethers: HardhatEthers;
  }
}
```

---

## 10. Summary

The v2→v3 migration is **substantially complete**. The plugin architecture has been
fully migrated from imperative v2 APIs to declarative v3 APIs:

- `extendConfig` → `hookHandlers.config` (pass-through, matches v2 no-op)
- `extendEnvironment` + `lazyObject` → `hookHandlers.hre.created` hook
- `extendProvider` + `ProviderWrapper` → `hookHandlers.network` (`newConnection` + `onRequest`)
- `scope().task()` / `subtask()` → `emptyTask([...]).build()` + `task([...]).build()`
- `HardhatPluginError` from `hardhat/plugins` → from `@nomicfoundation/hardhat-errors`

The v3 plugin is mock-only and does not support live networks (Sepolia/mainnet).
The `hre.fhevm` API surface is compatible with v2 for test code.
