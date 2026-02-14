# Phase 2 Core Context: Hardhat v2 -> v3 Migration

## Objective
This context supports **PRD Phase 2 (Core Plugin Migration)** in `scripts/smithers-hh-v3/prompts/prd.md`:
- Scaffold and migrate `@fhevm/hardhat-plugin-v3`
- Replace v2 imperative integration (`extendConfig`, `extendEnvironment`, `extendProvider`) with v3 declarative plugin API
- Keep fhevm core internals (environment + mock engine behavior) as stable as possible

## Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## Source Inventory

### v2 plugin source (`packages/hardhat-plugin/src`)
Directory listing (key files/areas):
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

### Hardhat v3 source
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat` does not exist in this checkout.
Equivalent package path used:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

v3 plugin API references read:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/hook-manager.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/plugins/resolve-plugin-list.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

Reference plugin example read:
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/internal/hook-handlers/network.ts`

### mock-utils source (`packages/mock-utils/src`)
Directory listing includes `ethers/`, `fhevm/`, `relayer-sdk/`, `utils/`.
Migration-relevant files read:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`

## v2 Entry Point and Behavior Summary

### v2 entry point (`packages/hardhat-plugin/src/index.ts`)
Current v2 plugin startup is side-effect driven:
- imports `@nomicfoundation/hardhat-ethers`
- calls:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- loads tasks and type extensions by import side effects

### v2 config/environment/provider integration
- `ConfigExtender.ts`: currently a no-op extender
- `EnvironmentExtender.ts`:
  - keeps singleton `fhevmContext`
  - uses `lazyObject` to lazily build `FhevmEnvironment`
  - sets `env.fhevm = lazyObject(() => fhevmContext.get().externalFhevmAPI)`
- `ProviderExtender.ts` + `FhevmProviderExtender.ts`:
  - wraps EIP-1193 provider via `ProviderWrapper`
  - intercepts RPC methods
  - forwards unknown methods to wrapped provider

### v2 RPC interception surface (`FhevmProviderExtender.request`)
- `eth_estimateGas`: increases estimate by 120%
- `eth_sendTransaction`: enriches/mutates provider errors for clearer fhevm failures
- `evm_revert`: custom revert handling path
- custom relayer/mock RPC methods:
  - `fhevm_relayer_metadata`
  - `fhevm_relayer_v1_user_decrypt`
  - `fhevm_relayer_v1_public_decrypt`
  - `fhevm_relayer_v1_input_proof`
  - `fhevm_get_clear_text`

### v2 task behavior
From `tasks/builtin-tasks.ts` and `tasks/fhevm.ts`:
- overrides runtime tasks used by test/node/compile/clean flows
- deploys and initializes fhevm before `test` and node lifecycle hooks
- injects remappings/source paths into compile pipeline
- defines fhevm CLI scope tasks (`user-decrypt`, `public-decrypt`, compatibility checks, config resolution)

## Hardhat v3 Plugin API Facts (source-backed)

### Declarative plugin object
`HardhatPlugin` in `types/plugins.ts` supports:
- `id` (required)
- `npmPackage`
- `dependencies` (lazy imports returning `{ default: HardhatPlugin }`)
- `hookHandlers` by hook category
- `tasks` array of built task definitions

### Hook categories and execution
- core hook categories from `types/hooks.ts`: `config`, `hre`, etc.
- network hooks are provided by module augmentation in network-manager:
  - `newConnection`
  - `onRequest`
  - `closeConnection`
  (see `network-manager/type-extensions/hooks.ts`)
- chained semantics are handled by `HookManagerImplementation.runHandlerChain(...)`
  (see `internal/core/hook-manager.ts`)

### Task declarations in v3
From `internal/core/config.ts` + `types/tasks.ts`:
- `task(id, description).setAction(...).build()`
- `overrideTask(id).setAction(...).build()`
- `emptyTask(id, description).build()`
- task IDs can be `string | string[]` (useful for scoped commands)
- plugin publishes task definitions via `HardhatPlugin.tasks`

### Error API changes
- `hardhat/src/plugins.ts` re-exports `HardhatPluginError` from `@nomicfoundation/hardhat-errors`
- typed `HardhatError` descriptors are exposed via `HardhatError.ERRORS`

## Mock-utils Capabilities to Reuse in v3
- `index.ts` re-exports relayer constants/types and mock primitives
- `FhevmMockProvider`:
  - detects provider/network type (Hardhat, Hardhat node, Anvil, Sepolia, Mainnet)
  - exposes helper methods for `setCode`, impersonation, chain metadata
- `MockCoprocessor`:
  - event processing and handle DB integration
  - computes mock input-proof signatures
- `MockFhevmInstance`:
  - user/public decrypt flows and ACL/KMS/input-verifier checks

## v2 -> v3 Mapping for Phase 2 Implementation

| v2 API / pattern | v2 location | v3 target |
|---|---|---|
| `extendConfig(configExtender)` | `packages/hardhat-plugin/src/index.ts` | `hookHandlers.config` with `extendUserConfig`/`validateUserConfig`/`resolveUserConfig` |
| `extendEnvironment(envExtender)` | `packages/hardhat-plugin/src/index.ts` | `hookHandlers.hre.created` |
| `extendProvider(...)` + `ProviderWrapper` subclass | `packages/hardhat-plugin/src/internal/ProviderExtender.ts`, `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts` | `hookHandlers.network.newConnection` + `onRequest` (+ `closeConnection`) |
| `lazyObject` for `hre.fhevm` | `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts` | eager/lazy initialization inside `hre.created` hook with explicit context storage |
| side-effect task registration (`task`, `subtask`, `scope`) | `packages/hardhat-plugin/src/tasks/*.ts` | declarative task definitions in plugin `tasks: []`, each `.build()` |
| runtime module augmentation (`hardhat/types/runtime`) | `packages/hardhat-plugin/src/type-extensions.ts` | v3 module augmentation (`hardhat/types/hre`, plus network/config if needed) |
| `HardhatPluginError` from `hardhat/plugins` | `packages/hardhat-plugin/src/error.ts` | `HardhatPluginError`/`HardhatError` from `@nomicfoundation/hardhat-errors` |

## Current v3 target package status (for implementation baseline)
- `packages/hardhat-plugin-v3/src/index.ts` already defines declarative plugin object with `config`/`hre`/`network` hook handler factories and dependency on `@nomicfoundation/hardhat-ethers`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/` contains initial stubs/partial logic
- remaining work is parity migration of v2 behavior into these v3 hooks/tasks/types

## Phase-2 Core Implementation Guidance (short)
1. Port provider wrapper behavior into `network.onRequest` first (RPC interception parity).
2. Keep singleton context semantics from v2 env extender in `hre.created`.
3. Migrate task overrides to declarative builders with array task IDs for scoped commands.
4. Update all plugin errors/imports to `@nomicfoundation/hardhat-errors` with typed codes.
5. Preserve `hre.fhevm` external API shape by keeping `FhevmEnvironment`/`FhevmExternalAPI` behavior unchanged where possible.
