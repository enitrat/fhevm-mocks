# Hardhat v3 Plugin Migration Specification

## Overview

This document specifies the migration from `@fhevm/hardhat-plugin` (Hardhat v2) to
`@fhevm/hardhat-plugin-v3` (Hardhat v3). The v3 plugin provides the same fhevm
API surface so user code (tests, scripts) requires minimal changes.

**Migration Status:** The v3 plugin at `packages/hardhat-plugin-v3/` has completed
Phases 2–6 (core migration, tests, E2E, consolidation, and production API
alignment). Phase 6 (`connection.fhevm` + mock auto-setup) is complete.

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
  conditionalDependencies?: Array<{...}>;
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

**Hook handler factory pattern:**

```typescript
export type HookHandlerCategoryFactories = {
  [HookCategoryNameT in keyof HardhatHooks]?: () => Promise<{
    default: HookHandlerCategoryFactory<HookCategoryNameT>;
  }>;
};

export type HookHandlerCategoryFactory<
  CategoryNameT extends keyof HardhatHooks,
> = () => Promise<Partial<HardhatHooks[CategoryNameT]>>;
```

Each factory is:
1. An async function that dynamic-imports a module
2. That module's default export is a factory function
3. The factory function returns a partial hooks object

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
- `validateUserConfig(config)` — returns `HardhatUserConfigValidationError[]`
- `resolveUserConfig(userConfig, resolveConfigVar, next)` — resolve to HardhatConfig

#### 1.2.2 HRE Hook (hooks.ts:222-227)

```typescript
export interface HardhatRuntimeEnvironmentHooks {
  created: (context: HookContext, hre: HardhatRuntimeEnvironment) => Promise<void>;
}
```

The `created` hook fires once after HRE construction. Replaces v2's `extendEnvironment`.
Note: `HookContext` is `Omit<HardhatRuntimeEnvironment, "tasks">` (hooks.ts:33).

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
- **New argument types**: `ArgumentType.STRING_WITHOUT_DEFAULT` for required string params (no default value)

### 1.4 Network Connection Model

**Source:** `hardhat/src/types/network.ts` ✓ VERIFIED

V3 has a fundamentally different network model:
- **NetworkManager** — `hre.network.connect()` creates `NetworkConnection` objects
- **Multiple connections** — v3 supports simultaneous network connections
- **No global provider** — each connection has its own `provider: EthereumProvider`
- **Connection lifecycle** — `newConnection` → `onRequest` → `closeConnection`

```typescript
export interface NetworkConnection<ChainTypeT> {
  readonly id: number;
  readonly networkName: string;
  readonly networkConfig: Readonly<NetworkConfig>;
  readonly chainType: ChainTypeT;
  readonly provider: EthereumProvider;
  close(): Promise<void>;
}
```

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

**Reference:** `hardhat-ethers` v4 type extension (`hardhat-ethers/src/type-extensions.ts`):
```typescript
import "hardhat/types/network";
declare module "hardhat/types/network" {
  interface NetworkConnection<ChainTypeT> {
    ethers: HardhatEthers;
  }
}
```

### 1.7 HH v3 Package Exports

**Source:** `hardhat/package.json:18-42` ✓ VERIFIED

Key exports:
- `hardhat/config` — `defineConfig()`, `task()`, `overrideTask()`, `emptyTask()`, types
- `hardhat/plugins` — `HardhatPluginError` re-export from `@nomicfoundation/hardhat-errors`
- `hardhat/types/plugins` — `HardhatPlugin`, `HookHandlerCategoryFactories`
- `hardhat/types/hooks` — `HardhatHooks`, `NetworkHooks`, `ConfigHooks`, `HookContext`
- `hardhat/types/hre` — `HardhatRuntimeEnvironment`
- `hardhat/types/network` — `NetworkConnection`, `NetworkManager`
- `hardhat/types/providers` — `EIP1193Provider`, `JsonRpcRequest`, `JsonRpcResponse`
- `hardhat/types/tasks` — `TaskDefinition`, builders
- `hardhat/types/arguments` — `ArgumentType` enum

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
| `src/internal/ConfigExtender.ts` | Config extender (no-op) | 3 |
| `src/internal/EnvironmentExtender.ts` | Creates `FhevmEnvironment`, sets `hre.fhevm` via `lazyObject` | 39 |
| `src/internal/ProviderExtender.ts` | Creates `FhevmProviderExtender` wrapping EIP-1193 provider | 21 |
| `src/internal/provider/FhevmProviderExtender.ts` | RPC method interception via `ProviderWrapper` | 402 |
| `src/internal/FhevmEnvironment.ts` | Core orchestrator: deploy, init, addresses, signers | ~1095 |
| `src/internal/FhevmExternalAPI.ts` | Public API implementing `HardhatFhevmRuntimeEnvironment` | 439 |
| `src/internal/FhevmDebugger.ts` | Debug utilities | ~104 |
| `src/internal/FhevmEnvironmentPaths.ts` | Path management for cacheDir, solidity files | ~239 |
| `src/internal/constants.ts` | Hardcoded addresses, versions, config | 91 |
| `src/internal/error.ts` | `assertHHFhevm()` helper | 7 |
| `src/internal/types.ts` | Internal type definitions | ~20 |
| `src/internal/deploy/*` | Contract deployment/setup code (4 files) | ~400 |
| `src/internal/errors/*` | FHEVM contract error parsing (2 files) | ~200 |
| `src/internal/utils/*` | Utility helpers (5 files) | ~250 |

**Total: ~3600 lines across ~30 files**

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
| `vars` | `hardhat/config` | Config variable access |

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

### 2.4 V2 Task Overrides

✓ VERIFIED in `tasks/builtin-tasks.ts` (lines 1-149):

| Task | Override Type | Purpose |
|------|-------------|---------|
| `TASK_TEST` | `task()` override | Deploys FHEVM before running tests |
| `TASK_CLEAN` | `task()` override | Removes fhevm cache directory |
| `TASK_COMPILE_GET_REMAPPINGS` | `subtask()` override | Adds fhevm Solidity remappings |
| `TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS` | `subtask()` override | Adds fhevm Solidity source paths |
| `TASK_NODE_GET_PROVIDER` | `subtask()` override | Deploys FHEVM before node provider |
| `TASK_NODE_SERVER_READY` | `subtask()` override | Deploys FHEVM when node server starts |

### 2.5 V2 Custom Tasks

✓ VERIFIED in `tasks/fhevm.ts` (lines 1-341):

| Task | Parameters | Purpose |
|------|-----------|---------|
| `fhevm install-solidity` | `--ignoreCache` | Install fhevm Solidity files |
| `fhevm user-decrypt` | `--type`, `--handle`, `--user`, `--contract` | User-scoped decryption |
| `fhevm public-decrypt` | `--type`, `--handle` | Public decryption |
| `fhevm check-fhevm-compatibility` | `--address` | Check contract fhevm compatibility |
| `fhevm resolve-fhevm-config` | `--acl`, `--kms` | Resolve full fhevm config |

---

## 3. Complete API Mapping: V2 → V3

### 3.1 Plugin Entry Point

| V2 | V3 | Complexity |
|----|----|-----------|
| Side-effect import with `extendConfig/Environment/Provider` | Default export of `HardhatPlugin` object | Trivial |
| `import "@nomicfoundation/hardhat-ethers"` | `dependencies: () => [import("@nomicfoundation/hardhat-ethers")]` | Trivial |
| `import "./tasks/..."` side-effects | `tasks: TaskDefinition[]` in plugin object | Trivial |
| `import "./type-extensions"` side-effect | `import "./type-extensions.js"` side-effect (same) | Trivial |
| CJS module (`type: "commonjs"`) | ESM module (`type: "module"`, `.js` extensions) | Low |

### 3.2 Config Extension

| V2 | V3 | Complexity |
|----|----|-----------|
| `extendConfig(configExtender)` | No config hook handler (v2 was no-op) | N/A |
| `ConfigExtender` callback type | Not needed — v2 was a no-op | N/A |

### 3.3 Environment Extension

| V2 | V3 | Complexity |
|----|----|-----------|
| `extendEnvironment(envExtender)` | `hookHandlers.hre` → `created` hook | Low |
| `lazyObject(() => new FhevmEnv(hre))` | Direct instantiation in `created` hook | Low |
| `hre.fhevm = lazyObject(...)` | `networkConnection["fhevm"] = api` in `network.newConnection` | **Medium** |
| Module-level `fhevmContext` singleton | Same pattern (module singleton) | Trivial |
| `debug("@fhevm/hardhat*")` on verbose | Not implemented in v3 | N/A |

### 3.4 Provider Extension / RPC Interception

| V2 | V3 | Complexity |
|----|----|-----------|
| `extendProvider(fn)` returning `ProviderWrapper` | `hookHandlers.network` → `newConnection` + `onRequest` + `closeConnection` | **High** |
| `ProviderWrapper` subclass with `request()` | `onRequest` hook handler (functional, no class) | **High** |
| `request(args: RequestArguments)` returning raw result | `onRequest(ctx, conn, jsonRpcReq, next)` returning `JsonRpcResponse` | **High** |
| `args.method` + `args.params` | `jsonRpcRequest.method` + `jsonRpcRequest.params` | Low |
| `this._wrappedProvider.request(args)` | `next(context, networkConnection, jsonRpcRequest)` | Low |
| Single provider per HRE | Multiple network connections (must track per-connection state) | **Medium** |
| Raw result return | Must wrap in `{ jsonrpc: "2.0", id: req.id, result }` | **Medium** |
| `ProviderError` error handling | No ProviderError — errors are JSON-RPC responses with `error` field | **Medium** |

### 3.5 Task Migration

| V2 | V3 | Complexity |
|----|----|-----------|
| `task(TASK_TEST, async (args, hre, runSuper) => {...})` | Not migrated — mock setup via network hooks | N/A |
| `task(TASK_CLEAN, ...)` | Not migrated — no cacheDir in v3 | N/A |
| `subtask(TASK_COMPILE_*).setAction(...)` | Not migrated — v3 compilation system differs | N/A |
| `subtask(TASK_NODE_*).setAction(...)` | Not migrated — node support via hooks | N/A |
| `scope("fhevm", desc)` | `emptyTask(["fhevm"], desc).build()` | Trivial |
| `fhevmScope.task("user-decrypt").addParam(...)` | `task(["fhevm", "user-decrypt"]).addOption({name: ..., type: STRING_WITHOUT_DEFAULT})` | Low |
| `fhevmScope.subtask("install-solidity")` | `task(["fhevm", "install-solidity"])` (no subtask concept) | Low |
| `.addParam("type", desc)` | `.addOption({ name: "type", description, type: ArgumentType.STRING_WITHOUT_DEFAULT, defaultValue: undefined })` | Low |
| `.addFlag("ignoreCache", desc)` | `.addFlag({ name: "ignoreCache", description })` | Trivial |
| Inline action function | `setAction(() => import("./actions/file.js"))` (lazy module) | Low |

### 3.6 Error Handling

| V2 | V3 | Complexity |
|----|----|-----------|
| `import { HardhatPluginError } from "hardhat/plugins"` | `import { HardhatPluginError } from "@nomicfoundation/hardhat-errors"` | Trivial |
| `new HardhatPluginError(pluginName, msg, parent)` | `new HardhatPluginError(pluginId, msg, parent)` (same signature) | Trivial |
| `ProviderError` from `hardhat/internal/core/providers/errors` | No equivalent — not needed in v3 | N/A |
| `import { HardhatError } from "@nomicfoundation/hardhat-errors"` for assertion errors | Same (v3 uses this too) | Trivial |

### 3.7 Module Augmentation

| V2 | V3 | Complexity |
|----|----|-----------|
| `declare module "hardhat/types/runtime"` | `declare module "hardhat/types/network"` | Trivial |
| Extends `HardhatRuntimeEnvironment.fhevm` | Extends `NetworkConnection.fhevm` | **Medium** |

---

## 4. V3 Migration Status

### 4.1 Current V3 Plugin Source Files (25 files)

✓ VERIFIED via filesystem glob:

| File | Lines | Role |
|------|-------|------|
| `src/index.ts` | 21 | Plugin entry: HardhatPlugin with hre + network hooks, tasks, deps |
| `src/type-extensions.ts` | 13 | Module augmentation for `NetworkConnection.fhevm` |
| `src/types.ts` | 277 | Public types: `HardhatFhevmRuntimeEnvironment`, helpers, debugger |
| `src/error.ts` | 15 | `HardhatFhevmError` extends `HardhatPluginError` |
| `src/task-names.ts` | 29 | Task scope/name constants with JSDoc |
| `src/testing.ts` | 29 | `setActiveMockCoprocessor`, `getActiveMockCoprocessor`, `clearActiveMockCoprocessor` |
| `src/internal/hook-handlers/hre.ts` | 97 | HRE `created` hook, initializes `fhevmContext` singleton |
| `src/internal/hook-handlers/network.ts` | 829 | All RPC interception: 8 methods + `newConnection` + `closeConnection` |
| `src/internal/FhevmEnvironment.ts` | 949 | Core class: builds `externalFhevmApi`, encrypt/decrypt, buffered input |
| `src/internal/mock-infrastructure.ts` | ~250 | Idempotent mock infrastructure deployment and verification |
| `src/internal/relayer-input-proof.ts` | 83 | Handle computation and persistence for input proofs |
| `src/internal/provider-context.ts` | ~30 | Active provider tracking tied to connection lifecycle |
| `src/internal/mock-coprocessor-context.ts` | ~20 | Module-level mock coprocessor tracking |
| `src/internal/constants.ts` | 13 | Minimal constants: `FHEVM_HANDLE_VERSION`, `FHEVM_SOLIDITY_PACKAGE` |
| `src/internal/error.ts` | ~7 | `assertHHFhevm` helper |
| `src/internal/type-guards.ts` | ~20 | `isRecord`, `parseNonNegativeSafeInteger`, `parseNonNegativeSafeIntegerOrUndefined` |
| `src/internal/tasks/index.ts` | 114 | All 7 task definitions with array IDs |
| `src/internal/tasks/actions/setup.ts` | ~10 | Setup task: explicit v2-compatible no-op |
| `src/internal/tasks/actions/install-solidity.ts` | ~20 | Install solidity task: accepts args, performs no-op |
| `src/internal/tasks/actions/network-connection.ts` | ~20 | Connection helper for task actions (`connect` + `close`) |
| `src/internal/tasks/actions/user-decrypt.ts` | ~40 | User decrypt CLI action |
| `src/internal/tasks/actions/public-decrypt.ts` | ~25 | Public decrypt CLI action |
| `src/internal/tasks/actions/check-fhevm-compatibility.ts` | ~25 | Check compatibility action |
| `src/internal/tasks/actions/resolve-fhevm-config.ts` | ~20 | Resolve config action |
| `src/internal/tasks/actions/task-options.ts` | ~40 | Shared task param validation helpers |

### 4.2 Current V3 Plugin Test Files (33 files)

| Category | Count | Description |
|----------|-------|-------------|
| Unit tests | 16 | Hook handlers, task actions, error, constants, type-guards, provider-context, testing.ts |
| E2E tests | 13 | APlusB, counters (public/user), ACL, init check, operators (euint8/32/64), randomness, ConfidentialERC20 |
| Shared helpers/fixtures | 13 | HRE bootstrap, scenario helpers, operator definitions, fixture project helpers |

### 4.3 Completed Migration ✓ VERIFIED

| Component | Status | Notes |
|-----------|--------|-------|
| Plugin entry point | ✅ | Declarative `HardhatPlugin` with hooks, tasks, dependencies |
| Type extensions | ✅ | `"hardhat/types/network"` augmentation for `connection.fhevm` |
| HRE hook | ✅ | Creates `FhevmEnvironment` and stores it in `fhevmContext` |
| Network hooks | ✅ | All 8 RPC methods + newConnection + closeConnection |
| Task definitions | ✅ | 7 tasks with array IDs, lazy actions |
| Task actions | ✅ | 6 action modules + shared connection helper |
| Error class | ✅ | Uses `@nomicfoundation/hardhat-errors` |
| FhevmEnvironment | ✅ | Rewritten for v3 (mock-only, ~949 lines) |
| Provider context | ✅ | Module-level provider tracking (no `network.connect()` fallback path) |
| Mock infrastructure | ✅ | Auto-setup is performed in `network.newConnection` |
| Mock coprocessor context | ✅ | Module-level coprocessor tracking + testing export |
| Constants | ✅ | Minimal — only what's needed |
| Types | ✅ | v3-specific, concrete types (not `unknown`) |
| Package.json | ✅ | ESM, `hardhat ^3.0.0`, minimal deps |
| Unit tests | ✅ | Comprehensive coverage |
| E2E tests | ✅ | Full encrypt→compute→decrypt with real assertions |

### 4.4 Architecture Differences (V2 → V3 FhevmEnvironment)

The v3 `FhevmEnvironment` is a **complete rewrite** that is significantly simpler than v2:

| Aspect | V2 | V3 |
|--------|----|----|
| Size | ~1095 lines | ~949 lines |
| Deploy logic | Full deploy pipeline with signers, contracts, addresses | No deployment (mock coprocessor setup externally) |
| Provider model | `FhevmMockProvider` abstraction | `getLatestProvider()` tracked from active network connections |
| Instance model | `FhevmInstance` from `@zama-fhe/relayer-sdk` | No relayer SDK (mock-only) |
| API class | Separate `FhevmExternalAPI` class (439 lines) | Inline `externalFhevmApi` object in constructor |
| Decrypt | Via relayer SDK instance with KMS signatures | Via `MockCoprocessor.queryHandlesBytes32AsHex()` |
| Encrypt | Via relayer SDK `createEncryptedInput` | Via `MockRelayerEncryptedInput` with buffered operations |
| Network support | Mock + Sepolia + Mainnet + Anvil | Mock only (`isMock: true`) |
| Error reporting | Full `FhevmContractError` parsing with contract interfaces | Stub `tryParseFhevmError` returning undefined |
| Debug | Full `FhevmDebugger` class | Stub debugger (returns zero values) |
| HCU | Via `CoprocessorEventsHandler` | Stub returning `{ totalCost: 0n }` |

### 4.5 Not Migrated / Intentionally Excluded

| V2 Component | V3 Status | Reason |
|-------------|-----------|--------|
| `TASK_TEST` override (deploy before test) | ❌ Not needed | Mock coprocessor setup handled externally |
| `TASK_CLEAN` override (rm cacheDir) | ❌ Not needed | No cacheDir concept in v3 |
| `TASK_COMPILE_*` overrides | ❌ Not needed | V3 compilation system differs |
| `TASK_NODE_*` overrides | ❌ Not needed | Node support via hooks |
| `FhevmEnvironmentPaths` | ❌ Excluded | No cache dir management |
| `FhevmDebugger` (real impl) | ⚠️ Stub | Only stubbed in v3 |
| `@zama-fhe/relayer-sdk` integration | ❌ Excluded | V3 is mock-only |
| `deploy/` (setup, addresses, contracts) | ❌ Excluded | No contract deployment in v3 plugin itself |
| `errors/FhevmContractError*` | ⚠️ Stub | `tryParseFhevmError` returns undefined |
| `utils/solidityCoverage` | ❌ Excluded | No coverage integration |
| `utils/env` (env variable access) | ❌ Excluded | No env-based address resolution |
| `utils/hh` (HRE checks) | ❌ Excluded | Not needed |
| `FhevmExternalAPI` (separate class) | ❌ Refactored | Inlined into FhevmEnvironment constructor |

---

## 5. Dependency Changes

### 5.1 Package.json Comparison

**dependencies:**

| V2 | V3 | Notes |
|----|----|-------|
| `@fhevm/host-contracts` | devDependencies (E2E tests need it) | Moved, not removed |
| `debug` | ❌ Removed | Not used |
| `picocolors` | ❌ Removed | Not used |
| `dotenv` | ❌ Removed | Not used |
| `resolve` | ❌ Removed | Not used |
| N/A | `@nomicfoundation/hardhat-errors` | ✅ Added (sole runtime dep) |

**peerDependencies:**

| V2 | V3 | Notes |
|----|----|-------|
| `hardhat ^2.0.0` | `hardhat ^3.0.0` | Major version bump |
| `@nomicfoundation/hardhat-ethers ^3.1.3` | `@nomicfoundation/hardhat-ethers ^4.0.0` | v4 for HH v3 |
| `ethers ^6.16.0` | `ethers ^6.16.0` | Same |
| `@fhevm/mock-utils 0.4.0` | `@fhevm/mock-utils 0.4.0` | Same |
| `@fhevm/solidity ^0.10.0` | ❌ Removed | Not needed as peer dep |
| `@zama-fhe/relayer-sdk 0.4.0` | ❌ Removed | Not needed (mock-only) |
| `encrypted-types ^0.0.4` | ❌ Removed | Not needed |

**devDependencies:**

| V2 | V3 | Notes |
|----|----|-------|
| `hardhat ^2.x` | `hardhat ^3.0.0` | ✅ Updated |
| `@nomicfoundation/hardhat-ethers ^3.x` | `^4.0.0` | ✅ Updated for v3 |
| `@fhevm/host-contracts` | ✅ Added | E2E tests need contract artifacts |
| `@fhevm/solidity` | ✅ Added | E2E test contracts use FHE imports |
| `@openzeppelin/contracts` | ✅ Added | ConfidentialERC20 E2E tests |
| `@nomicfoundation/hardhat-chai-matchers` | ❌ Removed | Tests use node:test + assert |
| `chai` / `chai-as-promised` | ❌ Removed | Tests use node assert |
| `ts-node` | ❌ Removed | Node 24 runs TS natively |
| `solidity-coverage` | ❌ Removed | Not supported yet |
| `typechain` / `@typechain/hardhat` | ❌ Removed | Not needed |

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
V3 `onRequest()`: returns `{ jsonrpc: "2.0", id, result }` `JsonRpcResponse` objects.

### 6.5 FHEVM API Access (Impact: HIGH)

V2: `hre.fhevm.*`
V3: `connection.fhevm.*` via `NetworkConnection` extension

### 6.6 Module Augmentation Path (Impact: LOW)

V2: `"hardhat/types/runtime"` → V3: `"hardhat/types/network"`

### 6.7 Error Import Path (Impact: LOW)

V2: `hardhat/plugins` → V3: `@nomicfoundation/hardhat-errors`

### 6.8 ESM vs CJS (Impact: MEDIUM)

V2: CommonJS (`type: "commonjs"`) → V3: ESM (`type: "module"`, `.js` extensions required)

### 6.9 Task Actions (Impact: LOW)

V2: Inline actions in task registration files
V3: Lazy-loaded modules via `setAction(() => import("./path.js"))` returning `{ default: fn }`

---

## 7. Risk Assessment

### 7.1 High Risk

| Area | Risk | Status |
|------|------|--------|
| Network hook model | RPC interception returns `JsonRpcResponse` objects. Incorrect wrapping causes silent failures. | ✅ Mitigated — comprehensive E2E tests with decrypt assertions |
| Provider access | Multi-connection model means no guaranteed single provider. | ✅ Mitigated — connection lifecycle tracking + explicit active-connection requirement |
| Missing task overrides | V2's `TASK_TEST` deploys FHEVM contracts before tests. | ✅ Mitigated — mock coprocessor context handles setup externally |
| Phase 6: `connection.fhevm` | Moving from `hre.fhevm` to `connection.fhevm` requires updating ALL call sites | ✅ Mitigated — task actions/tests now use `network.connect()` + `connection.fhevm` |

### 7.2 Medium Risk

| Area | Risk | Status |
|------|------|--------|
| Compilation hooks | V2 overrides `TASK_COMPILE_GET_REMAPPINGS`. V3 has different compilation. | ℹ️ Users must configure remappings in hardhat.config.ts |
| Live network support | V3 is mock-only. No relayer SDK integration. | Acceptable for current phase. Can be added later. |
| `handleEvmRevert` | Must sync mock coprocessor state with EVM snapshot/revert. | ✅ Implemented in network.ts |
| Phase 6: Mock auto-deploy | Infrastructure deployment must be idempotent and detect Hardhat network | ✅ Mitigated — `ensureMockInfrastructure` called in `network.newConnection` |

### 7.3 Low Risk

| Area | Risk | Status |
|------|------|--------|
| Type extensions | Path change `runtime` → `hre` | ✅ Correct |
| Error handling | Error class migration | ✅ Same constructor signature |
| Task definitions | V3 task builder API | ✅ All 7 tasks implemented |
| ESM migration | `.js` extensions, `type: "module"` | ✅ Complete |

---

## 8. Phase 6 Delivery — `connection.fhevm` & Mock Auto-Setup

### 8.1 Final State

✓ VERIFIED: The v3 plugin now exposes fhevm on `NetworkConnection`:

- `src/type-extensions.ts` augments `"hardhat/types/network"` with `fhevm`
- `src/internal/hook-handlers/hre.ts` only initializes/stores `FhevmEnvironment`
- `src/internal/hook-handlers/network.ts` sets `networkConnection["fhevm"]`
- Task actions and tests access fhevm through `connection.fhevm`

### 8.2 Final Architecture

The plugin follows the hardhat-ethers v4 connection-level augmentation pattern:

```typescript
import "hardhat/types/network";
declare module "hardhat/types/network" {
  interface NetworkConnection<ChainTypeT> {
    fhevm: HardhatFhevmRuntimeEnvironment;
  }
}
```

### 8.3 Delivered Scope

| Area | Delivered change |
|------|------------------|
| API surface | Removed `hre.fhevm`; `connection.fhevm` is the only runtime access |
| Runtime interface | Removed `initializeCLIApi()` from public runtime API |
| Task layer | Removed initialize task action; `fhevm setup`/`install-solidity` are explicit no-ops |
| Provider lifecycle | Removed `network.connect()` fallback path from runtime methods |
| Mock deployment | Added idempotent auto-setup in `network.newConnection` via `ensureMockInfrastructure` |
| Docs | Updated README/custom-tasks and migration context for Phase 6 completion |

### 8.4 Validation

- `node --test ./test/**/*.test.ts` passes for unit + e2e coverage
- `npm run check` passes in `packages/hardhat-plugin-v3`
- No remaining `hre.fhevm` or `initializeCLIApi` runtime references in plugin source

---

## 9. Reference: Canonical V3 Plugin Pattern

From `hardhat-ethers` v4 (`hardhat-ethers/src/` in the v3 repo):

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
    connection.ethers = await initializeEthers(
      connection.provider,
      connection.networkName,
      connection.networkConfig,
      context.artifacts,
    );
    return connection;
  },
});

// src/type-extensions.ts
import "hardhat/types/network";
declare module "hardhat/types/network" {
  interface NetworkConnection<ChainTypeT> {
    ethers: HardhatEthers;
  }
}
```

---

## 10. Summary

The v2→v3 migration is **complete for Phases 2–6**. The plugin architecture
has been fully migrated from imperative v2 APIs to declarative v3 APIs:

- `extendConfig` → No-op omitted (v2 was also no-op)
- `extendEnvironment` + `lazyObject` → `hookHandlers.hre.created` hook
- `extendProvider` + `ProviderWrapper` → `hookHandlers.network` (`newConnection` + `onRequest` + `closeConnection`)
- `scope().task()` / `subtask()` → `emptyTask([...]).build()` + `task([...]).build()`
- `HardhatPluginError` from `hardhat/plugins` → from `@nomicfoundation/hardhat-errors`

The v3 plugin is mock-only and does not support live networks (Sepolia/mainnet).
Phase 6 (`connection.fhevm` + mock auto-setup) is complete.

Comprehensive test coverage:
- 16 unit test files
- 13 E2E test files (APlusB, counters, ACL, operators euint8/32/64, rand, ConfidentialERC20)
- All E2E tests use `userDecryptEuint()` / `publicDecryptEuint()` with real computation assertions
