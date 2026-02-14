# Hardhat v2 -> v3 Migration Specification: @fhevm/hardhat-plugin

## 1. Executive Summary

This document specifies the migration of `@fhevm/hardhat-plugin` from Hardhat v2 to v3,
producing a new `@fhevm/hardhat-plugin-v3` package at `packages/hardhat-plugin-v3/`.

**Key v3 changes affecting this plugin:**
- Plugin definition is now a **declarative `HardhatPlugin` object** (not imperative side-effects)
- Provider wrapping via `ProviderWrapper` is **removed** — replaced by `onRequest` network hook
- Environment extension via `lazyObject` is **removed** — replaced by `hre.created` hook
- Config extension uses hook chain-of-responsibility pattern
- Tasks are **declared in the plugin object**, not as side-effects
- ESM-only with `.js` extensions required
- `HardhatPluginError` moves to `@nomicfoundation/hardhat-errors` (re-exported from `hardhat/plugins`)
- `hre.network.provider` -> `(await hre.network.connect()).provider`
- `hre.network.name` -> `connection.networkName`
- `scope()` -> `emptyTask(["scope-name"], desc).build()`
- `subtask()` -> use hooks or task override pattern

---

## 2. Complete v2 API -> v3 API Mapping

### 2.1 Plugin Definition

| v2 Pattern | v3 Equivalent | Notes |
|---|---|---|
| `import "hardhat/config"; extendConfig(fn)` | `HardhatPlugin.hookHandlers.config` -> `extendUserConfig` hook | Chain-of-responsibility pattern |
| `import "hardhat/config"; extendEnvironment(fn)` | `HardhatPlugin.hookHandlers.hre` -> `created` hook | Direct initialization, no `lazyObject` |
| `import "hardhat/config"; extendProvider(fn)` | `HardhatPlugin.hookHandlers.network` -> `newConnection` / `onRequest` hooks | No `ProviderWrapper` class |
| `import "./tasks/..."` (side-effect imports) | `HardhatPlugin.tasks: [...]` array | Declarative task definitions |

### 2.2 Config Extension

| v2 | v3 | File |
|---|---|---|
| `configExtender: ConfigExtender` | `ConfigHooks.extendUserConfig(config, next)` | `hook-handlers/config.ts` |
| Direct mutation of config object | Call `next(config)` then merge result | Chain pattern |
| N/A | `ConfigHooks.validateUserConfig(config)` -> returns errors | Optional validation |
| N/A | `ConfigHooks.resolveUserConfig(userConfig, resolve, next)` | Resolution phase |

### 2.3 Environment Extension

| v2 | v3 | File |
|---|---|---|
| `lazyObject(() => new FhevmEnvironment(hre))` | Direct init in `HardhatRuntimeEnvironmentHooks.created(context, hre)` | `hook-handlers/hre.ts` |
| `env.fhevm = lazyObject(() => ...)` | `hre.fhevm = new FhevmExternalAPI(...)` | `hook-handlers/hre.ts` |
| `import { lazyObject } from "hardhat/plugins"` | **Removed** — use direct init or getters | N/A |
| `import { EnvironmentExtender } from "hardhat/types"` | `import { HardhatRuntimeEnvironmentHooks } from "hardhat/types/hooks"` | Type imports |
| `HardhatRuntimeEnvironment` from `"hardhat/types/runtime"` | `HardhatRuntimeEnvironment` from `"hardhat/types/hre"` | Module augmentation |

### 2.4 Provider / Network

| v2 | v3 | Notes |
|---|---|---|
| `class FhevmProviderExtender extends ProviderWrapper` | **No class** — use `onRequest` hook handler | Biggest structural change |
| `ProviderWrapper` from `"hardhat/plugins"` | **Removed** in v3 | Use hooks instead |
| `providerExtender: ProviderExtender` callback | `NetworkHooks.newConnection(context, next)` + `NetworkHooks.onRequest(context, conn, req, next)` | Two hooks needed |
| `args.method` switch in `request()` | `jsonRpcRequest.method` switch in `onRequest` | Same logic, different wrapper |
| `this._wrappedProvider.request(args)` | `return next(context, connection, jsonRpcRequest)` | Chain to next handler |
| Return value directly | Return `{ jsonrpc: "2.0", id: req.id, result: ... }` | Must wrap in JsonRpcResponse |
| `RequestArguments { method, params }` | `JsonRpcRequest { jsonrpc, id, method, params }` | v3 has full JSON-RPC shape |
| `hre.network.provider` | `(await hre.network.connect()).provider` | Connection-based model |
| `hre.network.name` | `connection.networkName` | Per-connection |

### 2.5 Tasks

| v2 | v3 | Notes |
|---|---|---|
| `task(TASK_TEST, async (args, hre, runSuper) => {...})` | `overrideTask("test").setAction(() => import("./actions/test.js")).build()` | Lazy-loaded, in plugin's `tasks` array |
| `task(TASK_CLEAN, ...)` | `overrideTask("clean").setAction(() => import("./actions/clean.js")).build()` | Same pattern |
| `subtask(TASK_COMPILE_GET_REMAPPINGS).setAction(...)` | Use `solidity` hook (`preprocessSolcInputBeforeBuilding`) or config hooks | No direct subtask equivalent |
| `subtask(TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS).setAction(...)` | Use solidity config (e.g., `npmFilesToBuild`) or solidity hooks | v3 has different compilation architecture |
| `subtask(TASK_NODE_GET_PROVIDER).setAction(...)` | `overrideTask("node").setAction(...)` or `newConnection` hook | Different lifecycle |
| `subtask(TASK_NODE_SERVER_READY).setAction(...)` | `overrideTask("node").setAction(...)` | Fold into node override |
| `scope("fhevm", desc)` | `emptyTask(["fhevm"], desc).build()` | Scope -> empty task |
| `fhevmScope.task("user-decrypt")` | `task(["fhevm", "user-decrypt"], desc).setAction(...)` | Array ID format |
| `fhevmScope.subtask("install-solidity")` | `task(["fhevm", "install-solidity"], desc).setAction(...)` | Subtasks are just nested tasks |
| `.addParam("name", desc)` | `.addOption({ name, description, defaultValue })` | Different API shape |
| `.addFlag("name", desc)` | `.addFlag({ name, description })` | Object argument |
| Inline action function | `setAction(async () => import("./path.js"))` returning `{ default: fn }` | Lazy-loaded modules |

### 2.6 Errors

| v2 | v3 | Notes |
|---|---|---|
| `import { HardhatPluginError } from "hardhat/plugins"` | `import { HardhatPluginError } from "hardhat/plugins"` (re-export) OR `from "@nomicfoundation/hardhat-errors"` | Same name, different source |
| `new HardhatPluginError("plugin-name", msg, parent?)` | `new HardhatPluginError("plugin-id", msg, parent?)` | Constructor identical |
| `ProviderError` from `"hardhat/internal/core/providers/errors"` | `ProviderRpcError` from `"hardhat/types/providers"` | Interface, not class |

### 2.7 Type Extensions

| v2 | v3 | File |
|---|---|---|
| `declare module "hardhat/types/runtime"` | `declare module "hardhat/types/hre"` | `type-extensions.ts` |
| Augments `HardhatRuntimeEnvironment` | Same | Same |
| N/A | `declare module "hardhat/types/network"` for `NetworkConnection` | If adding per-connection fields |

---

## 3. File-by-File Migration Plan

### 3.1 Current State of v3 Scaffold

| File | Status | What's Missing |
|------|--------|----------------|
| `src/index.ts` | Partial | Missing `tasks` array |
| `src/type-extensions.ts` | Done | Correctly augments `hardhat/types/hre` |
| `src/types.ts` | Stub | Missing typed decrypt methods, encrypt methods, etc. |
| `src/internal/hook-handlers/config.ts` | Done | No-op pass-through matches v2 |
| `src/internal/hook-handlers/hre.ts` | Done | Good architecture with factory pattern for testability |
| `src/internal/hook-handlers/network.ts` | Partial | Only `eth_estimateGas` 120% done; missing 7 FHEVM RPC method handlers |
| `src/internal/FhevmEnvironment.ts` | Stub | Returns mock zeros; needs full 1096-line port from v2 |
| `test/*.test.ts` | Has tests | Tests for config, hre, network hook handlers exist |
| `package.json` | Done | ESM, hardhat ^3.0.0, @nomicfoundation/hardhat-errors ^3.0.0 |

### 3.2 Files to Create/Port from v2

#### Priority 1: Foundation (Low Complexity)

| Target File | Source File | Action | Complexity |
|---|---|---|---|
| `src/error.ts` | `src/error.ts` | Port with `HardhatPluginError` from `@nomicfoundation/hardhat-errors` | Trivial |
| `src/task-names.ts` | `src/task-names.ts` | Direct copy | Trivial |
| `src/internal/error.ts` | `src/internal/error.ts` | Direct copy (uses `HardhatFhevmError`) | Trivial |
| `src/internal/constants.ts` | `src/internal/constants.ts` | Direct copy (no HH API deps) | Trivial |
| `src/internal/types.ts` | `src/internal/types.ts` | Port; update `FhevmProvider` if needed | Trivial |

#### Priority 2: Core Internal Logic (Medium Complexity)

| Target File | Source File | Action | Complexity |
|---|---|---|---|
| `src/types.ts` | `src/types.ts` | Port full `HardhatFhevmRuntimeEnvironment` with all 25+ methods | Medium |
| `src/internal/FhevmEnvironmentPaths.ts` | Same | Direct port; update import paths to ESM `.js` | Low |
| `src/internal/FhevmExternalAPI.ts` | Same | Port; update HRE type imports | Medium |
| `src/internal/FhevmDebugger.ts` | Same | Direct port | Low |
| `src/internal/deploy/*.ts` (4 files) | Same | Port; may need provider access updates | Medium |
| `src/internal/errors/*.ts` (2 files) | Same | Port; update `ProviderError` usage | Low |
| `src/internal/utils/*.ts` (6 files) | Same | Port; update HRE type imports | Low |

#### Priority 3: FhevmEnvironment (High Complexity)

| Target File | Source File | Action | Complexity |
|---|---|---|---|
| `src/internal/FhevmEnvironment.ts` | Same | Major refactor for v3 network model | **High** |

Changes needed:
- `this._hre.network.name` -> use stored network name from connection
- `this._hre.network.provider` -> use connection-based provider
- `this._hre.network.config` -> use connection-based config
- `this._hre.ethers.provider` -> depends on hardhat-ethers v4 model
- `this._hre.ethers.getSigners()` -> depends on hardhat-ethers v4 model
- `this._hre.hardhatArguments.verbose` -> `hre.globalOptions`
- `vars.get("KEY")` -> `configVariable()` + resolver
- Network name checks `=== "hardhat"` -> `=== "default"` or check config type

#### Priority 4: Network Hook Handler (High Complexity)

| Target File | Source Files | Action | Complexity |
|---|---|---|---|
| `src/internal/hook-handlers/network.ts` | `ProviderExtender.ts` + `FhevmProviderExtender.ts` | Full rewrite of RPC interception | **High** |

The 400-line `FhevmProviderExtender` must be decomposed:
- 8 RPC method handlers -> individual handler functions
- `RequestArguments` -> `JsonRpcRequest` (different shape)
- Raw return values -> `JsonRpcResponse` wrappers
- `this._wrappedProvider.request()` -> `next(context, connection, request)`
- `this._config`, `this._networkName` -> from `networkConnection` param
- `fhevmContext.get()` -> module-level singleton (same pattern)
- `new EthersT.BrowserProvider(this._wrappedProvider)` -> per-connection provider

#### Priority 5: Task Migration (Medium Complexity)

| Target File | Source File | Action | Complexity |
|---|---|---|---|
| `src/index.ts` (tasks array) | `tasks/builtin-tasks.ts` + `tasks/fhevm.ts` | Declarative task definitions in plugin object | Medium |
| `src/tasks/actions/test-override.ts` | Inline in `builtin-tasks.ts` | Extract test task action | Low |
| `src/tasks/actions/clean-override.ts` | Inline in `builtin-tasks.ts` | Extract clean task action | Low |
| `src/tasks/actions/node-override.ts` | Inline in `builtin-tasks.ts` | Extract node task action | Low |
| `src/tasks/actions/fhevm-user-decrypt.ts` | Inline in `fhevm.ts` | Extract user-decrypt action | Low |
| `src/tasks/actions/fhevm-public-decrypt.ts` | Inline in `fhevm.ts` | Extract public-decrypt action | Low |
| `src/tasks/actions/fhevm-check-compatibility.ts` | Inline in `fhevm.ts` | Extract check-compatibility action | Low |
| `src/tasks/actions/fhevm-resolve-config.ts` | Inline in `fhevm.ts` | Extract resolve-config action | Low |
| `src/tasks/actions/fhevm-install-solidity.ts` | Inline in `fhevm.ts` | Extract install-solidity action | Low |

---

## 4. Detailed Migration per Area

### 4.1 Plugin Entry Point (`src/index.ts`)

**Current v3 scaffold:**
```typescript
import "./type-extensions.js";
import type { HardhatPlugin } from "hardhat/types/plugins";

const hardhatPlugin: HardhatPlugin = {
  id: "fhevm-hardhat-plugin-v3",
  hookHandlers: {
    config: () => import("./internal/hook-handlers/config.js"),
    hre: () => import("./internal/hook-handlers/hre.js"),
    network: () => import("./internal/hook-handlers/network.js"),
  },
  npmPackage: "@fhevm/hardhat-plugin-v3",
  dependencies: () => [import("@nomicfoundation/hardhat-ethers")],
};
export default hardhatPlugin;
```

**Needs to add:**
```typescript
tasks: [
  ...builtinTaskOverrides,  // test, clean, node overrides
  ...fhevmTasks,            // fhevm scope + custom tasks
],
```

### 4.2 Network Hook Handler (`src/internal/hook-handlers/network.ts`)

**Current v3 scaffold** has only `eth_estimateGas` handling. Must add:

```typescript
// RPC methods to handle in onRequest:
case "eth_estimateGas":       // 120% gas increase (DONE)
case "eth_sendTransaction":   // Error decoration
case "evm_revert":            // Coprocessor state sync
case relayer.RELAYER_METADATA:           // Mock metadata
case relayer.RELAYER_V1_USER_DECRYPT:    // Mock user decrypt
case relayer.RELAYER_V1_PUBLIC_DECRYPT:  // Mock public decrypt
case relayer.RELAYER_V1_INPUT_PROOF:     // Mock input proof
case relayer.FHEVM_GET_CLEAR_TEXT:       // Mock clear text query
```

**JsonRpcResponse wrapping pattern:**
```typescript
// For mock handlers that return results directly:
function wrapResult(request: JsonRpcRequest, result: unknown): SuccessfulJsonRpcResponse {
  return { jsonrpc: "2.0", id: request.id, result };
}

// For handlers that delegate to next and modify results:
const response = await next(context, networkConnection, jsonRpcRequest);
if (isSuccessfulJsonRpcResponse(response)) {
  return { ...response, result: modifyResult(response.result) };
}
return response;
```

### 4.3 FhevmEnvironment Adaptation

The `FhevmEnvironment` (1096 lines) has these v2-specific access patterns to update:

| v2 Code | v3 Equivalent | Location |
|---|---|---|
| `this._hre.network.name` | Receive from connection or store at init | 15+ places |
| `this._hre.network.provider` | Connection-based provider | 5+ places |
| `this._hre.network.config.chainId` | From connection config | 3 places |
| `"url" in this.hre.network.config` | From connection config | 1 place |
| `this.hre.ethers.provider` | From connection ethers | 10+ places |
| `this.hre.ethers.getSigners()` | From connection ethers | 2 places |
| `this.hre.ethers.getSigner(addr)` | From connection ethers | 2 places |
| `this.hre.ethers.resolveAddress(addr)` | Direct ethers call | 1 place |
| `vars.get("KEY")` | configVariable + resolver | 1 place |
| `this._hre.hardhatArguments.verbose` | `hre.globalOptions` | 0 (in EnvironmentExtender) |
| `this._hre.userConfig.networks?.hardhat` | `hre.userConfig.networks?.default` | 1 place (coverage) |

**Recommended strategy**: Create a connection in the `hre.created` hook and pass it to FhevmEnvironment. Store it as a module-level reference accessible by the network hooks.

### 4.4 Task Definitions

**Builtin task overrides** (from `builtin-tasks.ts`):

```typescript
import { overrideTask } from "hardhat/config";
import { ArgumentType } from "hardhat/types/arguments";

export const builtinTaskOverrides = [
  // Test task override
  overrideTask("test")
    .setAction(async () => import("./actions/test-override.js"))
    .build(),

  // Clean task override
  overrideTask("clean")
    .setAction(async () => import("./actions/clean-override.js"))
    .build(),

  // Node task override (combines TASK_NODE_GET_PROVIDER and TASK_NODE_SERVER_READY)
  overrideTask("node")
    .setAction(async () => import("./actions/node-override.js"))
    .build(),
];
```

**Fhevm custom tasks** (from `fhevm.ts`):

```typescript
import { emptyTask, task } from "hardhat/config";
import { ArgumentType } from "hardhat/types/arguments";

export const fhevmTasks = [
  // Scope
  emptyTask(["fhevm"], "Fhevm related commands").build(),

  // install-solidity
  task(["fhevm", "install-solidity"], "Install fhevm solidity files")
    .addFlag({ name: "ignoreCache", description: "Force recompute addresses" })
    .setAction(async () => import("./actions/fhevm-install-solidity.js"))
    .build(),

  // user-decrypt
  task(["fhevm", "user-decrypt"], "Performs user decryption")
    .addOption({ name: "type", description: "FHEVM type name", type: ArgumentType.STRING_WITHOUT_DEFAULT, defaultValue: undefined })
    .addOption({ name: "handle", description: "Byte-32 handle", type: ArgumentType.STRING_WITHOUT_DEFAULT, defaultValue: undefined })
    .addOption({ name: "user", description: "User account index", type: ArgumentType.STRING_WITHOUT_DEFAULT, defaultValue: undefined })
    .addOption({ name: "contract", description: "Contract address", type: ArgumentType.STRING_WITHOUT_DEFAULT, defaultValue: undefined })
    .setAction(async () => import("./actions/fhevm-user-decrypt.js"))
    .build(),

  // ... similar for public-decrypt, check-fhevm-compatibility, resolve-fhevm-config
];
```

**NOTE**: v2 `.addParam()` creates required params (no default). v3 uses `ArgumentType.STRING_WITHOUT_DEFAULT` with `defaultValue: undefined` to achieve the same effect.

---

## 5. Dependency Changes

### 5.1 package.json (Already Done)

The v3 scaffold already has correct dependencies:
```json
{
  "name": "@fhevm/hardhat-plugin-v3",
  "type": "module",
  "peerDependencies": {
    "hardhat": "^3.0.0",
    "@nomicfoundation/hardhat-ethers": "^4.0.0",
    "@fhevm/mock-utils": "0.4.0",
    "@fhevm/solidity": "^0.10.0",
    "@zama-fhe/relayer-sdk": "0.4.0",
    "ethers": "^6.16.0"
  },
  "dependencies": {
    "@fhevm/host-contracts": "0.10.0",
    "@nomicfoundation/hardhat-errors": "^3.0.0",
    "debug": "^4.1.1",
    "picocolors": "^1.1.1",
    "dotenv": "^16.5.0",
    "resolve": "^1.22.10"
  }
}
```

---

## 6. Breaking Changes

### 6.1 For Plugin Consumers

| Change | Impact | Mitigation |
|---|---|---|
| Config: `import "@fhevm/hardhat-plugin"` -> `plugins: [fhevmPlugin]` | **High** — Every user must update config | Documentation + migration guide |
| `hre.network.provider` -> connection-based | **Medium** — Affects tests using provider directly | Most tests use `hre.ethers` |
| Network name `"hardhat"` -> `"default"` | **Medium** — Config references need updating | Migration guide |
| ESM-only | **Medium** — CJS configs must migrate | v3 itself requires ESM |

### 6.2 Internal Breaking Changes

| Change | Impact | Area |
|---|---|---|
| No `ProviderWrapper` class | High | Provider interception completely restructured |
| No `lazyObject` | Low | Direct initialization instead |
| No compile subtasks | High | Must use hooks or config instead |
| No `TASK_*` constants from `hardhat/builtin-tasks/task-names` | Medium | Define own or use literals |
| `RequestArguments` -> `JsonRpcRequest` | Medium | Different shape for RPC params |
| Provider error types differ | Medium | `ProviderError` -> `ProviderRpcError` interface |

---

## 7. Risk Assessment

| Area | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| Network hooks (onRequest) | **High** | High | High | Start here; prototype early; test with mock RPC calls |
| Compile subtask migration | **High** | Medium | High | Research v3 solidity hooks; may need workaround |
| FhevmEnvironment adaptation | **Medium** | Medium | Medium | Keep changes minimal; adapter pattern |
| hardhat-ethers v4 compatibility | **Medium** | Medium | Medium | Test with v3 hardhat-ethers early |
| Task migration | **Low** | Low | Low | Mechanical transformation |
| Type extensions | **Low** | Low | Low | Simple module path change |
| Error handling | **Low** | Low | Low | Constructor compatible |

---

## 8. Recommended Migration Order

### Phase 1: Foundation (1 day)
1. Port `error.ts`, `internal/error.ts`, `task-names.ts`, `constants.ts`, `internal/types.ts`
2. Port full `types.ts` with complete `HardhatFhevmRuntimeEnvironment` interface
3. Verify `tsc --noEmit` passes

### Phase 2: Core Internal Logic (2 days)
1. Port `FhevmEnvironmentPaths.ts` (no HH API deps)
2. Port `FhevmExternalAPI.ts` (update imports)
3. Port `FhevmDebugger.ts` (update imports)
4. Port `deploy/*.ts` (4 files)
5. Port `errors/*.ts` (2 files)
6. Port `utils/*.ts` (6 files)
7. Verify `tsc --noEmit` passes

### Phase 3: FhevmEnvironment (2 days)
1. Port `FhevmEnvironment.ts` with v3 adaptations
2. Establish connection model (async init or stored connection)
3. Update all `hre.network.*` access patterns
4. Update `hre.ethers.*` access for hardhat-ethers v4
5. Verify `tsc --noEmit` passes

### Phase 4: Network Hooks (2 days)
1. Port all 8 RPC handlers from `FhevmProviderExtender` to `onRequest`
2. Implement `JsonRpcResponse` wrapping
3. Implement `newConnection` handler for state tracking
4. Verify `tsc --noEmit` passes

### Phase 5: Tasks (1-2 days)
1. Create task override definitions (test, clean, node)
2. Create fhevm custom task definitions
3. Create lazy-loaded action modules
4. Add tasks array to plugin index
5. Verify `tsc --noEmit` passes

### Phase 6: Testing (2-3 days)
1. Run existing scaffold tests
2. Port v2 integration tests
3. Add v3-specific tests (hook lifecycle, connection management)
4. Full build and typecheck verification

---

## 9. Verified Findings

### 9.1 HardhatPlugin Interface (VERIFIED)
**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts` lines 26-89
```typescript
interface HardhatPlugin {
  id: string;
  npmPackage?: string | null;
  dependencies?: () => Array<Promise<{ default: HardhatPlugin }>>;
  hookHandlers?: HookHandlerCategoryFactories;
  globalOptions?: GlobalOptionDefinition[];
  tasks?: TaskDefinition[];
}
```

### 9.2 Hook Handler Factory Pattern (VERIFIED)
**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts` lines 96-113
```typescript
type HookHandlerCategoryFactories = {
  [K in keyof HardhatHooks]?: () => Promise<{ default: HookHandlerCategoryFactory<K> }>;
};
type HookHandlerCategoryFactory<K> = () => Promise<Partial<HardhatHooks[K]>>;
```

Each hook handler file must export a **default async factory function** that returns a partial hooks object.

### 9.3 Network Hooks (VERIFIED)
**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
```typescript
interface NetworkHooks {
  newConnection<ChainTypeT>(context, next) => Promise<NetworkConnection<ChainTypeT>>;
  closeConnection<ChainTypeT>(context, networkConnection, next) => Promise<void>;
  onRequest<ChainTypeT>(context, networkConnection, jsonRpcRequest, next) => Promise<JsonRpcResponse>;
}
```

### 9.4 Task Builders (VERIFIED)
**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts` lines 43-67
```typescript
export function task(id: string | string[], description?: string): NewTaskDefinitionBuilder
export function emptyTask(id: string | string[], description: string): EmptyTaskDefinitionBuilder
export function overrideTask(id: string | string[]): TaskOverrideDefinitionBuilder
```

### 9.5 JsonRpcRequest/Response Format (VERIFIED)
**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/providers.ts`
- `onRequest` receives `JsonRpcRequest { jsonrpc, id, method, params }` (not `RequestArguments`)
- `onRequest` returns `JsonRpcResponse` (not raw values)
- All mock handlers must wrap results: `{ jsonrpc: "2.0", id: request.id, result: value }`

### 9.6 hardhat-ethers v4 (VERIFIED)
**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- hardhat-ethers v4 provides ethers on `NetworkConnection` (per-connection), not on HRE directly
- This means `hre.ethers.provider` becomes `connection.ethers.provider`
- `FhevmEnvironment` must receive a connection reference

### 9.7 HardhatPluginError (VERIFIED)
**Source**: v3 `hardhat/plugins` re-exports from `@nomicfoundation/hardhat-errors`
- Same API: `new HardhatPluginError(pluginId, message, parentError?)`
- Can import from either `hardhat/plugins` or `@nomicfoundation/hardhat-errors`

### 9.8 ProviderWrapper and lazyObject (VERIFIED - REMOVED)
Neither `ProviderWrapper` nor `lazyObject` exist in the v3 codebase.

### 9.9 Network Name "hardhat" -> "default" (VERIFIED)
**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- Default EDR network is `"default"` in v3 (was `"hardhat"` in v2)
- `"localhost"` still exists as HTTP network
- All `=== "hardhat"` checks need updating

---

## 10. Complete v2 Plugin Source Files

| File | Lines | Purpose |
|------|-------|---------|
| `src/index.ts` | 27 | Entry point: extendConfig, extendEnvironment, extendProvider |
| `src/error.ts` | 10 | HardhatFhevmError class |
| `src/type-extensions.ts` | 13 | Module augmentation for HRE |
| `src/types.ts` | 169 | Public API types (HardhatFhevmRuntimeEnvironment, debugger) |
| `src/task-names.ts` | 8 | Task scope and name constants |
| `src/tasks/builtin-tasks.ts` | 150 | 6 task/subtask overrides |
| `src/tasks/fhevm.ts` | 341 | 5 custom fhevm tasks |
| `src/internal/ConfigExtender.ts` | 3 | No-op config extender |
| `src/internal/EnvironmentExtender.ts` | 39 | Creates FhevmEnvironment, sets hre.fhevm |
| `src/internal/ProviderExtender.ts` | 21 | Creates FhevmProviderExtender |
| `src/internal/provider/FhevmProviderExtender.ts` | 402 | RPC method interception (8 handlers) |
| `src/internal/FhevmEnvironment.ts` | 1096 | Core orchestrator |
| `src/internal/FhevmExternalAPI.ts` | 438 | Public API implementation |
| `src/internal/FhevmDebugger.ts` | 104 | Debug decryption helpers |
| `src/internal/FhevmEnvironmentPaths.ts` | 239 | Path resolution utilities |
| `src/internal/constants.ts` | 91 | Configuration constants |
| `src/internal/error.ts` | 8 | assertHHFhevm utility |
| `src/internal/types.ts` | 20 | Internal types |
| `src/internal/deploy/*.ts` | ~400 | Contract deployment (4 files) |
| `src/internal/errors/*.ts` | ~200 | Error parsing (2 files) |
| `src/internal/utils/*.ts` | ~250 | Utilities (6 files) |
| **Total** | **~3600** | |
