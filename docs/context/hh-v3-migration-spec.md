# Hardhat v2 → v3 Migration Specification: @fhevm/hardhat-plugin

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
- `hre.network.provider` → `(await hre.network.connect()).provider`
- `hre.network.name` → `connection.networkName`
- `scope()` → `emptyTask(["scope-name"], desc).build()`
- `subtask()` → use hooks or task override pattern

---

## 2. Complete v2 API → v3 API Mapping

### 2.1 Plugin Definition

| v2 Pattern | v3 Equivalent | Notes |
|---|---|---|
| `import "hardhat/config"; extendConfig(fn)` | `HardhatPlugin.hookHandlers.config` → `extendUserConfig` hook | Chain-of-responsibility pattern |
| `import "hardhat/config"; extendEnvironment(fn)` | `HardhatPlugin.hookHandlers.hre` → `created` hook | Direct initialization, no `lazyObject` |
| `import "hardhat/config"; extendProvider(fn)` | `HardhatPlugin.hookHandlers.network` → `newConnection` / `onRequest` hooks | No `ProviderWrapper` class |
| `import "./tasks/..."` (side-effect imports) | `HardhatPlugin.tasks: [...]` array | Declarative task definitions |

### 2.2 Config Extension

| v2 | v3 | File |
|---|---|---|
| `configExtender: ConfigExtender` | `ConfigHooks.extendUserConfig(config, next)` | `hook-handlers/config.ts` |
| Direct mutation of config object | Call `next(config)` then merge result | Chain pattern |
| N/A | `ConfigHooks.validateUserConfig(config)` → returns errors | Optional validation |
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
| `scope("fhevm", desc)` | `emptyTask(["fhevm"], desc).build()` | Scope → empty task |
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
| `ProviderError` from `"hardhat/internal/core/providers/errors"` | Need to check v3 equivalent | May need adjustment |

### 2.7 Type Extensions

| v2 | v3 | File |
|---|---|---|
| `declare module "hardhat/types/runtime"` | `declare module "hardhat/types/hre"` | `type-extensions.ts` |
| Augments `HardhatRuntimeEnvironment` | Same | Same |
| N/A | `declare module "hardhat/types/network"` for `NetworkConnection` | If adding per-connection fields |

---

## 3. File-by-File Migration Plan

### 3.1 Files to Create (packages/hardhat-plugin-v3/src/)

| New File | Based On | Purpose | Complexity |
|---|---|---|---|
| `index.ts` | `index.ts` | Plugin definition object (default export) | Low |
| `type-extensions.ts` | `type-extensions.ts` | Module augmentation for `hardhat/types/hre` | Low |
| `error.ts` | `error.ts` | `HardhatFhevmError` using v3 error imports | Low |
| `types.ts` | `types.ts` | Public types (unchanged) | Trivial |
| `task-names.ts` | `task-names.ts` | Task name constants (unchanged) | Trivial |
| `internal/hook-handlers/config.ts` | `internal/ConfigExtender.ts` | Config hooks | Low |
| `internal/hook-handlers/hre.ts` | `internal/EnvironmentExtender.ts` | HRE created hook | Medium |
| `internal/hook-handlers/network.ts` | `internal/ProviderExtender.ts` + `provider/FhevmProviderExtender.ts` | Network hooks (onRequest, newConnection) | **High** |
| `tasks/builtin-tasks.ts` | `tasks/builtin-tasks.ts` | Task override definitions | Medium |
| `tasks/fhevm.ts` | `tasks/fhevm.ts` | Custom task definitions | Medium |
| `tasks/actions/test-override.ts` | Inline in `builtin-tasks.ts` | Test task override action | Low |
| `tasks/actions/clean-override.ts` | Inline in `builtin-tasks.ts` | Clean task override action | Low |
| `tasks/actions/node-override.ts` | Inline in `builtin-tasks.ts` | Node task override action | Low |
| `tasks/actions/fhevm-*.ts` | Inline in `fhevm.ts` | Custom task actions (one per task) | Low each |

### 3.2 Files to Copy Unchanged (or Near-Unchanged)

| File | Changes Needed |
|---|---|
| `internal/FhevmEnvironment.ts` | Update imports: `hardhat/types` → `hardhat/types/hre`, `hre.network.name` → connection-based access, `vars` import may change |
| `internal/FhevmExternalAPI.ts` | Update imports only |
| `internal/FhevmDebugger.ts` | Update imports only |
| `internal/FhevmEnvironmentPaths.ts` | No changes |
| `internal/constants.ts` | No changes |
| `internal/error.ts` | No changes |
| `internal/types.ts` | No changes |
| `internal/deploy/setup.ts` | Update `FhevmMockProvider` usage for v3 connection model |
| `internal/deploy/addresses.ts` | No changes expected |
| `internal/deploy/PrecompiledFhevmHostContracts.ts` | May need task invocation changes |
| `internal/deploy/ZamaConfigDotSol.ts` | No changes |
| `internal/errors/FhevmContractError.ts` | Update `ProviderError` import |
| `internal/errors/FhevmContractErrorList.ts` | No changes |
| `internal/utils/*.ts` | Most unchanged; `hh.ts` may need v3 HRE type updates |

---

## 4. Detailed Migration per Area

### 4.1 Plugin Entry Point (`src/index.ts`)

**Current v2:**
```typescript
import "@nomicfoundation/hardhat-ethers";
import { extendConfig, extendEnvironment, extendProvider } from "hardhat/config";
import "./tasks/builtin-tasks";
import "./tasks/fhevm";
import "./type-extensions";

extendConfig(configExtender);
extendEnvironment(envExtender);
extendProvider(providerExtender);
```

**Target v3:**
```typescript
import "./type-extensions.js";
import type { HardhatPlugin } from "hardhat/types/plugins";
import { overrideTask, emptyTask, task } from "hardhat/config";
// Import task definitions
import { builtinTaskOverrides } from "./tasks/builtin-tasks.js";
import { fhevmTasks } from "./tasks/fhevm.js";

const fhevmPlugin: HardhatPlugin = {
  id: "fhevm-hardhat-plugin",
  npmPackage: "@fhevm/hardhat-plugin",
  dependencies: () => [
    import("@nomicfoundation/hardhat-ethers"),  // For hre.ethers
  ],
  hookHandlers: {
    config: () => import("./internal/hook-handlers/config.js"),
    hre: () => import("./internal/hook-handlers/hre.js"),
    network: () => import("./internal/hook-handlers/network.js"),
  },
  tasks: [
    ...builtinTaskOverrides,
    ...fhevmTasks,
  ],
};

export default fhevmPlugin;
export * from "./types.js";
```

**Complexity: Low** — Mechanical transformation.

### 4.2 Config Hooks (`src/internal/hook-handlers/config.ts`)

**Current v2 `ConfigExtender`:** Empty (no-op).

**Target v3:**
```typescript
import type { ConfigHooks } from "hardhat/types/hooks";
import type { HardhatUserConfig, HardhatConfig } from "hardhat/types/config";

export default async (): Promise<Partial<ConfigHooks>> => ({
  extendUserConfig,
});

async function extendUserConfig(
  config: HardhatUserConfig,
  next: (nextConfig: HardhatUserConfig) => Promise<HardhatUserConfig>,
): Promise<HardhatUserConfig> {
  const extendedConfig = await next(config);
  // Currently a no-op in v2, but structure is ready for future extensions
  return extendedConfig;
}
```

**Complexity: Trivial** — The v2 config extender is a no-op.

### 4.3 HRE Hook (`src/internal/hook-handlers/hre.ts`)

**Current v2 `EnvironmentExtender`:**
- Creates `FhevmEnvironment` lazily via `lazyObject`
- Sets `hre.fhevm` = lazy proxy to `externalFhevmAPI`
- Stores `fhevmContext.fhevmEnv` for use by provider and tasks

**Target v3:**
```typescript
import type { HardhatRuntimeEnvironmentHooks, HookContext } from "hardhat/types/hooks";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

export default async (): Promise<Partial<HardhatRuntimeEnvironmentHooks>> => ({
  created: async (context: HookContext, hre: HardhatRuntimeEnvironment) => {
    const { FhevmEnvironment } = await import("../FhevmEnvironment.js");
    const { FhevmExternalAPI } = await import("../FhevmExternalAPI.js");

    const fhevmEnv = new FhevmEnvironment(hre);
    // Store reference for network hooks and tasks to access
    fhevmContext.fhevmEnv = fhevmEnv;
    hre.fhevm = fhevmEnv.externalFhevmAPI;
  },
});
```

**Key difference:** No `lazyObject` — direct initialization. The `FhevmEnvironment` constructor
is already lightweight (as noted in its comments), so this is safe.

**Risk: Medium** — Need to ensure `fhevmContext` is accessible from network hooks. In v2, it's a
module-level singleton. In v3, we need a shared state mechanism (module-level is still fine since
plugins are loaded once per HRE).

**Complexity: Medium**

### 4.4 Network Hooks (`src/internal/hook-handlers/network.ts`)

This is the **highest complexity** migration area. The v2 `FhevmProviderExtender` class (400+ lines)
must be decomposed into the v3 hook pattern.

**Current v2 flow:**
1. `providerExtender` creates `FhevmProviderExtender` wrapping the base provider
2. `FhevmProviderExtender.request()` intercepts all RPC calls via a switch statement
3. Custom methods (`fhevm_relayer_*`, `fhevm_get_clear_text`) handled locally
4. `eth_estimateGas` multiplied by 120%
5. `eth_sendTransaction` wrapped for error formatting
6. `evm_revert` triggers coprocessor state sync
7. All other methods forwarded to wrapped provider

**Target v3:**
```typescript
import type { HookContext, NetworkHooks } from "hardhat/types/hooks";
import type { ChainType, NetworkConnection } from "hardhat/types/network";
import type { JsonRpcRequest, JsonRpcResponse } from "hardhat/types/providers";

export default async (): Promise<Partial<NetworkHooks>> => ({
  async newConnection<ChainTypeT extends ChainType | string>(
    context: HookContext,
    next: (nextContext: HookContext) => Promise<NetworkConnection<ChainTypeT>>,
  ): Promise<NetworkConnection<ChainTypeT>> {
    const connection = await next(context);
    // Store connection info for onRequest to use
    // (block number, network name, config)
    return connection;
  },

  async onRequest<ChainTypeT extends ChainType | string>(
    context: HookContext,
    networkConnection: NetworkConnection<ChainTypeT>,
    jsonRpcRequest: JsonRpcRequest,
    next: (...) => Promise<JsonRpcResponse>,
  ): Promise<JsonRpcResponse> {
    switch (jsonRpcRequest.method) {
      case "eth_estimateGas":
        return handleEthEstimateGas(context, networkConnection, jsonRpcRequest, next);
      case "eth_sendTransaction":
        return handleEthSendTransaction(context, networkConnection, jsonRpcRequest, next);
      case "evm_revert":
        return handleEvmRevert(context, networkConnection, jsonRpcRequest, next);
      case relayer.RELAYER_METADATA:
        return handleFhevmRelayerMetadata(jsonRpcRequest);
      case relayer.RELAYER_V1_USER_DECRYPT:
        return handleFhevmRelayerV1UserDecrypt(jsonRpcRequest);
      // ... other fhevm_* methods
      default:
        return next(context, networkConnection, jsonRpcRequest);
    }
  },
});
```

**Critical differences:**
1. **Return type**: v2 returns the raw result; v3 must return `JsonRpcResponse` (`{ jsonrpc: "2.0", id, result }`).
2. **Error handling**: v2 catches `ProviderError`; v3 may have different error types.
3. **State access**: v2 uses `this._wrappedProvider`, `this._config`, `this._networkName`; v3 gets these from `networkConnection` params.
4. **Provider access**: v2 creates `EthersT.BrowserProvider(this._wrappedProvider)` in constructor; v3 must create it per-connection or cache it.
5. **Forward to underlying**: v2 calls `this._wrappedProvider.request(args)`; v3 calls `next(context, connection, request)`.

**Risk: High** — The `FhevmProviderExtender` has complex state management, error handling,
and provider access patterns that need careful adaptation.

**Complexity: High**

### 4.5 Task Overrides (`src/tasks/builtin-tasks.ts`)

**v2 tasks to migrate:**

| v2 Task | v3 Equivalent | Approach |
|---|---|---|
| `task(TASK_TEST)` override | `overrideTask("test")` | Deploy FHE contracts before tests |
| `task(TASK_CLEAN)` override | `overrideTask("clean")` | Clean `fhevmTemp/` cache |
| `subtask(TASK_COMPILE_GET_REMAPPINGS)` | Solidity hook or config | Add `@fhevm/solidity/config` remapping |
| `subtask(TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS)` | Solidity hook or config | Inject generated ZamaConfig.sol |
| `subtask(TASK_NODE_GET_PROVIDER)` | `overrideTask("node")` | Deploy when starting node |
| `subtask(TASK_NODE_SERVER_READY)` | Fold into node override | Deploy when starting node |

**v3 approach for compile subtasks:**

In v3, the compilation system is completely different. There are no subtasks like
`TASK_COMPILE_GET_REMAPPINGS` or `TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS`.

Instead, v3 provides:
- **`SolidityHooks.preprocessSolcInputBeforeBuilding`** — to modify the solc input (can add remappings)
- **`SolidityHooks.readSourceFile`** — to intercept file reads
- **Config-level `npmFilesToBuild`** — to include npm package files in compilation
- **`SolidityHooks.build`** — to intercept the build process

For the remappings (v2: `TASK_COMPILE_GET_REMAPPINGS`), the v3 approach is:
- Use `SolidityHooks.preprocessSolcInputBeforeBuilding` to inject remappings into solc input settings
- OR use the config hook to add source paths

For the source paths (v2: `TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS`), the v3 approach is:
- Use `SolidityHooks.build` to add extra root file paths
- OR use config to set `solidity.npmFilesToBuild`

**Complexity: Medium-High** — Compile task migration requires understanding v3's very different compilation architecture.

### 4.6 Custom Tasks (`src/tasks/fhevm.ts`)

**v2 uses `scope("fhevm")` with tasks/subtasks. v3 uses array-ID format:**

```typescript
// v3 equivalent
import { emptyTask, task } from "hardhat/config";

export const fhevmTasks = [
  // The scope itself
  emptyTask(["fhevm"], "Fhevm related commands").build(),

  // user-decrypt task
  task(["fhevm", "user-decrypt"], "Performs a user decryption...")
    .addOption({ name: "type", description: "...", defaultValue: "euint32" })
    .addOption({ name: "handle", description: "...", defaultValue: "" })
    .addOption({ name: "user", description: "...", defaultValue: "0" })
    .addOption({ name: "contract", description: "...", defaultValue: "" })
    .setAction(async () => import("./actions/fhevm-user-decrypt.js"))
    .build(),

  // public-decrypt task
  task(["fhevm", "public-decrypt"], "Performs a public decryption...")
    .addOption({ name: "type", description: "...", defaultValue: "" })
    .addOption({ name: "handle", description: "...", defaultValue: "" })
    .setAction(async () => import("./actions/fhevm-public-decrypt.js"))
    .build(),

  // ... other tasks
];
```

**Key changes:**
- `scope()` → `emptyTask(["fhevm"], desc).build()`
- `.addParam("name", desc)` → `.addOption({ name, description, defaultValue })`
  - v3 `addOption` requires a `defaultValue`; v2 `addParam` doesn't
  - For required params, use `type: ArgumentType.STRING_WITHOUT_DEFAULT, defaultValue: undefined`
- `.addFlag("name", desc)` → `.addFlag({ name, description })`
- `.setAction(async (args, hre) => { ... })` → `.setAction(async () => import("./actions/file.js"))` returning `{ default: fn }`
- `fhevmScope.subtask(name)` → `task(["fhevm", name], desc)` (subtasks become regular nested tasks)
- `fhevmContext.get()` → access fhevmEnv from hre or shared state

**Complexity: Medium** — Mostly mechanical, but task actions need to be split into separate files.

### 4.7 Type Extensions (`src/type-extensions.ts`)

**v2:**
```typescript
declare module "hardhat/types/runtime" {
  export interface HardhatRuntimeEnvironment {
    fhevm: HardhatFhevmRuntimeEnvironment;
  }
}
```

**v3:**
```typescript
import "hardhat/types/hre";
import type { HardhatFhevmRuntimeEnvironment } from "./types.js";

declare module "hardhat/types/hre" {
  export interface HardhatRuntimeEnvironment {
    fhevm: HardhatFhevmRuntimeEnvironment;
  }
}
```

**Complexity: Trivial**

### 4.8 Error Handling (`src/error.ts`)

**v2:**
```typescript
import { HardhatPluginError } from "hardhat/plugins";
export class HardhatFhevmError extends HardhatPluginError {
  constructor(message: string, parent?: Error) {
    super(constants.HARDHAT_PLUGIN_NAME, message, parent);
  }
}
```

**v3:**
```typescript
import { HardhatPluginError } from "hardhat/plugins";
// OR: import { HardhatPluginError } from "@nomicfoundation/hardhat-errors";
export class HardhatFhevmError extends HardhatPluginError {
  constructor(message: string, parent?: Error) {
    super("fhevm-hardhat-plugin", message, parent); // Use plugin id, not package name
  }
}
```

**Complexity: Trivial** — `hardhat/plugins` re-exports `HardhatPluginError` from `@nomicfoundation/hardhat-errors`.

---

## 5. FhevmEnvironment Adaptation

The `FhevmEnvironment` class (1096 lines) is the core orchestrator. Most of its internal logic
is independent of Hardhat APIs, but it has several touchpoints:

### 5.1 HRE Access Patterns

| v2 Access | v3 Equivalent | Impact |
|---|---|---|
| `this._hre.network.name` | Need to receive network name from hook context or store at init | Medium |
| `this._hre.network.provider` | Need connection-based provider access | Medium |
| `this._hre.ethers.provider` | Depends on hardhat-ethers v3 plugin | Low |
| `this._hre.ethers.getSigners()` | Depends on hardhat-ethers v3 plugin | Low |
| `this._hre.config.paths.root` | `hre.config.paths.root` (same) | None |
| `this._hre.hardhatArguments.verbose` | `hre.globalOptions` (different API) | Low |
| `vars` from `"hardhat/config"` | Check v3 availability | Low |

### 5.2 Recommended Approach

Keep `FhevmEnvironment` mostly unchanged. Create an adapter layer:

1. In the `hre.created` hook, pass the HRE to `FhevmEnvironment` constructor (same as v2)
2. Network-specific operations (provider access) are deferred until actually needed
3. The `fhevmContext` singleton pattern works the same way

**Key risk:** `FhevmEnvironment` heavily uses `this._hre.network.provider` and `this._hre.network.name`.
In v3, the network is connection-based. The environment needs to either:
- Store a default connection reference set during `newConnection`
- Accept connection as a parameter to methods that need it

---

## 6. Dependency Changes

### 6.1 package.json Updates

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

**Key changes:**
- `"type": "module"` — ESM required
- `hardhat: "^3.0.0"` peer dependency
- `@nomicfoundation/hardhat-ethers: "^4.0.0"` — v3-compatible version
- `@nomicfoundation/hardhat-errors` — new dependency for `HardhatPluginError`
- Remove `"hardhat/plugins"` imports that no longer exist

### 6.2 tsconfig.json Updates

```json
{
  "compilerOptions": {
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "target": "ES2022",
    "strict": true,
    "esModuleInterop": true,
    "outDir": "./dist",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

---

## 7. Breaking Changes

### 7.1 For Plugin Consumers

| Change | Impact | Mitigation |
|---|---|---|
| Config file: `import "@fhevm/hardhat-plugin"` → `plugins: [fhevmPlugin]` | **High** — Every user must update config | Documentation + migration guide |
| `hre.network.provider` → `(await hre.network.connect()).provider` | **Medium** — Only affects tests using provider directly | Most tests use `hre.ethers` instead |
| Task names may differ | **Low** — `test`, `clean`, `node` stay the same | Scope tasks use array IDs |
| ESM-only | **Medium** — Users with CJS configs must migrate | v3 itself requires ESM |

### 7.2 Internal Breaking Changes

| Change | Impact | Area |
|---|---|---|
| No `ProviderWrapper` | High | Provider interception completely restructured |
| No `lazyObject` | Low | Direct initialization instead |
| No subtasks for compile | High | Must use hooks or config instead |
| No `TASK_*` constants from `hardhat/builtin-tasks/task-names` | Medium | Must define own or use string literals |
| `RequestArguments` → `JsonRpcRequest` | Medium | Different shape for RPC params |
| Provider error types may differ | Medium | Error handling in `FhevmProviderExtender` |

---

## 8. Risk Assessment

| Area | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| Network hooks (onRequest) | **High** | High | High | Start here; prototype early; test with mock RPC calls |
| Compile subtask migration | **High** | Medium | High | Research v3 solidity hooks thoroughly; may need workaround |
| FhevmEnvironment adaptation | **Medium** | Medium | Medium | Keep changes minimal; use adapter pattern |
| hardhat-ethers v3 compatibility | **Medium** | Medium | Medium | Test with v3 hardhat-ethers early |
| Task migration | **Low** | Low | Low | Mechanical transformation |
| Type extensions | **Low** | Low | Low | Simple module path change |
| Error handling | **Low** | Low | Low | Constructor compatible |

---

## 9. Recommended Migration Order

### Phase 1: Scaffold + Entry Point (1-2 days)
1. Create `packages/hardhat-plugin-v3/` directory structure
2. Set up `package.json`, `tsconfig.json`
3. Create `src/index.ts` with `HardhatPlugin` object
4. Create `src/type-extensions.ts`
5. Create `src/error.ts`
6. Copy unchanged files (`types.ts`, `task-names.ts`, `constants.ts`)
7. **Verify: `tsc --noEmit` passes**

### Phase 2: Hook Handlers (2-3 days)
1. Implement `hook-handlers/config.ts` (trivial — no-op)
2. Implement `hook-handlers/hre.ts` (medium — FhevmEnvironment init)
3. Implement `hook-handlers/network.ts` (high — RPC interception)
4. Copy `FhevmEnvironment.ts` and adapt imports
5. Copy `FhevmExternalAPI.ts` and adapt imports
6. **Verify: `tsc --noEmit` passes**

### Phase 3: Task Migration (1-2 days)
1. Create builtin task overrides (`test`, `clean`, `node`)
2. Create fhevm custom tasks (`user-decrypt`, `public-decrypt`, etc.)
3. Create lazy-loaded action files
4. Handle compile-related tasks (may need solidity hooks)
5. **Verify: `tsc --noEmit` passes**

### Phase 4: Internal Logic Adaptation (1-2 days)
1. Copy and adapt remaining internal files
2. Update `FhevmEnvironment` for v3 HRE access patterns
3. Update deploy/setup for connection-based provider
4. Update error handling for v3 error types
5. **Verify: Full build passes**

### Phase 5: Testing (2-3 days)
1. Set up test infrastructure with v3
2. Port core tests (encryption, decryption)
3. Port task tests
4. Port provider interception tests
5. Add v3-specific tests
6. **Verify: All tests pass**

---

## 10. Verified Findings & Resolved Questions

### 10.1 hardhat-ethers v4 (VERIFIED)

**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/`

hardhat-ethers v4 for HH v3 extends `NetworkConnection` (not HRE directly):

```typescript
// type-extensions.ts
declare module "hardhat/types/network" {
  interface NetworkConnection<ChainTypeT...> {
    ethers: HardhatEthers;
  }
}
```

The `HardhatEthers` type provides the same helpers: `provider`, `getSigners()`, `getSigner()`,
`getContractFactory()`, etc. But they are accessed via `connection.ethers` not `hre.ethers`.

The `newConnection` hook in hardhat-ethers attaches ethers to each connection:
```typescript
async newConnection(context, next) {
  const connection = await next(context);
  connection.ethers = await initializeEthers(connection.provider, ...);
  return connection;
}
```

**Impact**: `FhevmEnvironment` must receive ethers from a connection, not from `hre`.

### 10.2 ProviderWrapper (VERIFIED — REMOVED)

Grep confirmed: `ProviderWrapper` does NOT exist in HH v3 codebase. Zero matches.
Also `lazyObject` does NOT exist — zero matches.

### 10.3 JsonRpcRequest / JsonRpcResponse Format (VERIFIED)

**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/providers.ts`

```typescript
interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: number | string;
  method: string;
  params?: unknown[] | object;
}

type JsonRpcResponse = SuccessfulJsonRpcResponse | FailedJsonRpcResponse;

interface SuccessfulJsonRpcResponse {
  jsonrpc: "2.0";
  id: number | string;
  result: unknown;
}
```

The `onRequest` hook receives `JsonRpcRequest` and returns `JsonRpcResponse`.
This means the fhevm handler must wrap its results:

```typescript
// v2 pattern
return metadata; // direct return

// v3 pattern
return { jsonrpc: "2.0", id: jsonRpcRequest.id, result: metadata };
```

### 10.4 Network Manager Default Network (VERIFIED)

**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`

The default network is resolved from `hre.globalOptions.network` (global `--network` CLI flag).
If not set, it defaults to `"default"` (the EDR-simulated network, replacing v2's `"hardhat"`).

The network name v2 calls `"hardhat"` is called `"default"` in v3. `"localhost"` still exists as an HTTP network.

### 10.5 `vars` API (VERIFIED — USED)

`FhevmEnvironment.ts` line 850: `const ZAMA_FHEVM_API_KEY = vars.get("ZAMA_FHEVM_API_KEY");`

In v3, replace with `configVariable()` + resolver:
```typescript
import { configVariable } from "hardhat/config";
const apiKeyVar = configVariable("ZAMA_FHEVM_API_KEY");
// Later, resolve via: await resolveConfigurationVariable(apiKeyVar).get()
```

### 10.6 ProviderError (VERIFIED — EXISTS DIFFERENTLY)

v2 uses:
- `import { ProviderError } from "hardhat/internal/core/providers/errors";`
- Used in `FhevmProviderExtender.ts` line 110: `if (e instanceof ProviderError || ProviderError.isProviderError(e))`

v3 has `ProviderRpcError` in `hardhat/types/providers`:
```typescript
interface ProviderRpcError extends Error {
  code: number;
  data?: unknown;
}
```

Need to update error handling to use the v3 `ProviderRpcError` interface or
a duck-typing check instead of class inheritance.

### 10.7 HardhatPluginError (VERIFIED — COMPATIBLE)

**Source**: `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
```typescript
export { HardhatPluginError } from "@nomicfoundation/hardhat-errors";
```

Same API: `new HardhatPluginError(pluginId, message, parentError?)`.
Can import from either `hardhat/plugins` or `@nomicfoundation/hardhat-errors`.

### 10.8 Network Name "hardhat" → "default" (VERIFIED)

v3 uses `"default"` as the default EDR-simulated network name (v2 used `"hardhat"`).

**Impact on FhevmEnvironment**: Many checks like `this._hre.network.name === "hardhat"` must be
updated to `"default"` or use the network type (`"edr-simulated"` vs `"http"`) instead.

---

## 11. Open Questions (Remaining)

1. **Compile hooks**: How exactly should remappings and extra source paths be injected in v3?
   Need to investigate `SolidityHooks` more thoroughly — look at `preprocessSolcInputBeforeBuilding`.

2. **`TASK_NODE_GET_PROVIDER` / `TASK_NODE_SERVER_READY`**: These v2 subtasks are used to deploy
   fhevm contracts when starting the node. In v3, the node task (`builtin:node`) does not have
   these subtasks. May need to override the `"node"` task or use `newConnection` hook instead.

3. **Parallel testing guard**: v2 blocks `parallel: true` in test task. v3 test task may have
   different parallel semantics that need investigation.
