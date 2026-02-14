# Phase 2 Core Context: Hardhat v2 to v3 Migration

## Scope (PRD pass 1/5 phase-2-core)
Source: `scripts/smithers-hh-v3/prompts/prd.md`

Core goals for this pass:
- migrate `@fhevm/hardhat-plugin` integration layer to Hardhat v3 declarative plugin API
- keep fhevm internals (`FhevmEnvironment`, mock coprocessor behavior) stable
- prepare `packages/hardhat-plugin-v3` for parity migration of hooks, RPC interception, and tasks

## Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## Required Directory Inventories

### v2 plugin (`packages/hardhat-plugin/src`) via `ls`/`fd`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

### Hardhat v3 source inventory
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat` is not present in this checkout.
Resolved v3 package path:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Key plugin API files:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity-test/index.ts`

Error package references:
- `/Users/msaug/zama/hardhat/v-next/hardhat-errors/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-errors/src/errors.ts`

### mock-utils (`packages/mock-utils/src`) via `fd`
Top-level modules:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

Migration-relevant files read:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/provider.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`

## v2 Entry Point Summary

From `packages/hardhat-plugin/src/index.ts`:
- imports `@nomicfoundation/hardhat-ethers`
- registers integration imperatively with:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- loads tasks and HRE types via side-effect imports

Related behavior:
- `EnvironmentExtender.ts` builds singleton `fhevmContext` and uses `lazyObject` for `env.fhevm`
- `ProviderExtender.ts` wraps provider with `FhevmProviderExtender`
- `FhevmProviderExtender.ts` intercepts:
  - `eth_estimateGas` (120 percent multiplier)
  - `eth_sendTransaction` (custom error mutation)
  - `evm_revert`
  - relayer methods: `fhevm_relayer_metadata`, `fhevm_relayer_v1_user_decrypt`, `fhevm_relayer_v1_public_decrypt`, `fhevm_relayer_v1_input_proof`
  - `fhevm_get_clear_text`
- `tasks/builtin-tasks.ts` hooks test/node/compile/clean flows
- `tasks/fhevm.ts` defines scoped CLI commands for decrypt/install/check/config resolution

## Hardhat v3 API Facts Needed for Migration

### Declarative plugin object
From `src/types/plugins.ts`:
- plugin shape is `HardhatPlugin`
- fields: `id`, optional `npmPackage`, lazy `dependencies`, optional `hookHandlers`, optional `tasks`
- hook handlers are lazy category factories returning `{ default: (...) => Promise<Partial<...>> }`

### Hook model
From `src/types/hooks.ts` + network manager type extensions:
- base categories include `config`, `hre`, etc.
- network hooks are added by module augmentation:
  - `newConnection`
  - `onRequest`
  - `closeConnection`
  - plus telemetry hooks
- `config` uses chain semantics:
  - `extendUserConfig(config, next)`
  - `validateUserConfig(config)`
  - `resolveUserConfig(userConfig, resolveConfigurationVariable, next)`
- `hre` exposes `created(context, hre)`

### Task model
From `src/internal/core/config.ts` and `src/types/tasks.ts`:
- `task(id, description)...setAction(...).build()`
- `overrideTask(id)...setAction(...).build()`
- `emptyTask(id, description).build()`
- task id supports `string | string[]` (used by builtin `task(["test","solidity"], ...)`)
- override actions receive `runSuper`

### Network abstraction
From `src/types/network.ts` and network-manager hook handlers:
- `hre.network.connect()` returns `NetworkConnection`
- provider interception is done in `network.onRequest(...)`, not wrapper subclassing
- per-connection state pattern uses `WeakMap<NetworkConnection, ...>` and cleanup in `closeConnection`

### Error handling
From `hardhat-errors`:
- `HardhatPluginError` now comes from `@nomicfoundation/hardhat-errors`
- typed Hardhat core descriptors exposed via `HardhatError.ERRORS`
- plugin errors should use stable `pluginId` and map to typed codes where applicable

## Phase-2 Core v2 to v3 Mapping

| v2 mechanism | v2 file(s) | v3 target |
|---|---|---|
| `extendConfig` | `packages/hardhat-plugin/src/index.ts` | plugin `hookHandlers.config` (`extendUserConfig` / `validateUserConfig` / `resolveUserConfig`) |
| `extendEnvironment` + `lazyObject` | `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts` | `hookHandlers.hre.created` to initialize `hre.fhevm` and singleton context |
| `extendProvider` + `ProviderWrapper` | `packages/hardhat-plugin/src/internal/ProviderExtender.ts`, `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts` | `hookHandlers.network.newConnection` + `onRequest` + `closeConnection` |
| task/subtask/scope side effects | `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`, `packages/hardhat-plugin/src/tasks/fhevm.ts` | declarative `tasks: TaskDefinition[]` with `task/overrideTask/emptyTask` builders and lazy action imports |
| runtime module augmentation | `packages/hardhat-plugin/src/type-extensions.ts` | `hardhat/types/hre` (and `hardhat/types/config`/network if needed) |
| plugin error import | `packages/hardhat-plugin/src/error.ts` | `@nomicfoundation/hardhat-errors` (`HardhatPluginError`, `HardhatError`) |

## Mock-utils Reuse Notes

From `packages/mock-utils/src/index.ts` exports:
- relayer constants and payload validators are already centralized
- `MockCoprocessor`, `MockFhevmInstance`, `FhevmMockProvider`, `FhevmDBMap` are reusable in v3 plugin
- `minimalProviderSend` and chain/protocol helpers in `packages/mock-utils/src/ethers/provider.ts` remain useful for provider-agnostic RPC flow

This supports keeping fhevm business logic stable while only changing Hardhat integration points.

## Immediate Implementation Guidance
1. Keep `packages/hardhat-plugin-v3/src/index.ts` as single declarative source of plugin hooks/tasks.
2. Port provider interception first into `internal/hook-handlers/network.ts` using per-connection state.
3. Rebuild task overrides/scoped commands with declarative task definitions and lazy action modules.
4. Move v2 runtime typings to v3 module augmentation (`hardhat/types/hre`).
5. Replace legacy plugin error imports with `@nomicfoundation/hardhat-errors` and typed codes.
