# Phase 2 Core Context: Hardhat v2 -> v3 Migration

## PRD Target
Source: `scripts/smithers-hh-v3/prompts/prd.md`

Target section: `[pass 1/5] phase-2-core` (`## Phase 2: Core Plugin Migration`).

Primary goals for this pass:
- migrate Hardhat integration from v2 imperative APIs to v3 declarative plugin APIs
- keep fhevm internals (environment, mock coprocessor, relayer behavior) mostly unchanged
- prepare `packages/hardhat-plugin-v3` for hook/task parity with v2 behavior

## Prompt References Reviewed
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## Directory Inventories

### v2 plugin: `packages/hardhat-plugin/src` (from `ls -1` + `fd`)
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

### Hardhat v3 source inventory
Requested path in prompt: `/Users/msaug/zama/hardhat/v-next/packages/hardhat/`

Resolved local path in this workspace:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`

Top-level source directory listing (`ls -1 /Users/msaug/zama/hardhat/v-next/hardhat/src`):
- `cli.ts`
- `config.ts`
- `hre.ts`
- `index.ts`
- `internal/`
- `lsp-helpers.ts`
- `plugins.ts`
- `types/`
- `utils/`

Key v3 plugin API reference files reviewed:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`

Supporting external plugin pattern reviewed:
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/type-extensions.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/internal/hook-handlers/network.ts`

### mock-utils: `packages/mock-utils/src` (from `ls -1` + `fd`)
Top-level:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

Migration-relevant mock-utils files reviewed:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`

## v2 Entry Point Summary (`packages/hardhat-plugin/src/index.ts`)
The v2 plugin currently:
- imports `@nomicfoundation/hardhat-ethers` as side effect
- calls `extendConfig(configExtender)`
- calls `extendEnvironment(envExtender)`
- calls `extendProvider(providerExtender)`
- side-effect imports task modules and runtime type extensions

Related v2 behaviors from referenced files:
- `EnvironmentExtender.ts`: singleton `fhevmContext`, `lazyObject` initialization, exposes `hre.fhevm`
- `ProviderExtender.ts`: wraps EIP-1193 provider with `FhevmProviderExtender`
- `FhevmProviderExtender.ts`: intercepts JSON-RPC methods (`fhevm_relayer_*`, `fhevm_get_clear_text`, `eth_estimateGas`, `eth_sendTransaction`, `evm_revert`)
- `tasks/builtin-tasks.ts`: overrides test/node/compile/clean lifecycle
- `tasks/fhevm.ts`: fhevm scoped CLI tasks (`user-decrypt`, `public-decrypt`, `install-solidity`, `check-fhevm-compatibility`, `resolve-fhevm-config`)

## Hardhat v3 API Facts (Authoritative)

### Declarative plugin object
From `src/types/plugins.ts`:
- plugin type is `HardhatPlugin`
- key fields: `id`, optional `npmPackage`, lazy `dependencies`, `hookHandlers`, `tasks`, `globalOptions`
- `hookHandlers` are lazy factories per hook category returning `{ default: factory }`

### Hook categories and signatures
From `src/types/hooks.ts` + network-manager type extension:
- base categories include `config`, `hre`, `configurationVariables`, `userInterruptions`
- network manager augments `HardhatHooks` with `network`
- network hook methods include:
  - `newConnection(context, next)`
  - `onRequest(context, connection, jsonRpcRequest, next)`
  - `closeConnection(context, connection, next)`
- config hooks are chain-based:
  - `extendUserConfig(config, next)`
  - `validateUserConfig(config)`
  - `resolveUserConfig(userConfig, resolveConfigurationVariable, next)`
- HRE hook: `created(context, hre)`

### Task definition model
From `src/internal/core/config.ts` and `src/types/tasks.ts`:
- new task: `task(id, description)...setAction(...).build()`
- override task: `overrideTask(id)...setAction(...).build()`
- empty/scope-style task: `emptyTask(id, description).build()`
- task ids may be `string | string[]` (for nested subtask-style ids)
- lazy action pattern used by builtins: `.setAction(async () => import("./task-action.js"))`

### Network connection model
From `src/types/network.ts` and network-manager handlers:
- `hre.network.connect(...)` returns `NetworkConnection`
- connection has `networkName`, `provider`, `close()`, etc.
- request interception is done in `network.onRequest`, not provider subclassing
- built-in implementation keeps per-connection state in `WeakMap<NetworkConnection, ...>` and clears it in `closeConnection`

### Error surface
From `hardhat/src/plugins.ts` and v3 conventions:
- plugin error source is `@nomicfoundation/hardhat-errors`
- v3 migration should use `HardhatError`/`HardhatPluginError` from this package and typed descriptors

## v2 -> v3 Core Mapping for fhevm

| v2 mechanism | v2 source | v3 equivalent |
|---|---|---|
| `extendConfig` | `packages/hardhat-plugin/src/index.ts` | `HardhatPlugin.hookHandlers.config` (`extendUserConfig`/`validateUserConfig`/`resolveUserConfig`) |
| `extendEnvironment` + `lazyObject` | `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts` | `hookHandlers.hre.created` with direct initialization of `hre.fhevm` |
| `extendProvider` + `ProviderWrapper` | `packages/hardhat-plugin/src/internal/ProviderExtender.ts`, `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts` | `hookHandlers.network.newConnection` + `onRequest` + `closeConnection` |
| side-effect task registration | `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`, `packages/hardhat-plugin/src/tasks/fhevm.ts` | declarative `tasks: TaskDefinition[]` entries using `.build()` |
| `scope("fhevm")` | `packages/hardhat-plugin/src/tasks/fhevm.ts` | `emptyTask(["fhevm"], ...).build()` + child tasks with array ids |
| module augmentation `hardhat/types/runtime` | `packages/hardhat-plugin/src/type-extensions.ts` | module augmentation `hardhat/types/hre` (+ `hardhat/types/network` where needed) |
| plugin errors from old imports | `packages/hardhat-plugin/src/error.ts` and callers | `@nomicfoundation/hardhat-errors` with typed error usage |

## Mock-utils Reuse Summary
From reviewed mock-utils files:
- `MockFhevmInstance` provides mock relayer/decrypt and ACL/KMS verification behavior used by provider RPC handlers
- `MockCoprocessor` provides event-driven handle processing and signature generation
- `FhevmDBMap` provides in-memory handle database with reset/query operations
- `index.ts` centralizes exports for relayer constants/helpers and contract wrappers, enabling reuse in v3 plugin without rewriting core fhe logic

## Implementation Guidance for Phase 2 Core
1. Keep `packages/hardhat-plugin-v3/src/index.ts` as declarative `HardhatPlugin` default export.
2. Port config/env/provider integration only; avoid rewriting `FhevmEnvironment` internals unless required by type/runtime differences.
3. Implement network interception via `network.onRequest` and maintain per-connection state (WeakMap pattern).
4. Convert v2 tasks/subtasks/scope to declarative task definitions with lazy action imports and explicit `.build()`.
5. Move type augmentations to v3 modules (`hardhat/types/hre`, `hardhat/types/config`, `hardhat/types/network`) using ESM `.js` import style.
6. Standardize error handling on `@nomicfoundation/hardhat-errors` and typed codes.
