# Phase 3 Tests Context: Hardhat v2 -> v3 Plugin Migration

## Scope
This document captures context for **[pass 1/5] phase-3-tests (Tests & Validation)** from:
- `scripts/smithers-hh-v3/prompts/prd.md`

PRD Phase 3 goals:
- Migrate test infrastructure to the v3 plugin.
- Ensure existing scenarios still pass.
- Add v3-specific coverage for hooks, network connections, and plugin loading.

PRD Phase 3 deliverables:
- Tests passing.
- Build + typecheck clean.
- Functional parity with v2 behavior.

## Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Inventory (`packages/hardhat-plugin/src/`)
Directory listing:
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Key v2 files for phase-3 test parity:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`

`packages/hardhat-plugin/src/index.ts` summary:
- Imports `@nomicfoundation/hardhat-ethers`.
- Uses imperative v2 APIs:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Registers tasks via side effects (`./tasks/builtin-tasks`, `./tasks/fhevm`).
- Loads runtime augmentation (`./type-extensions`).

Phase-3-relevant v2 behavior:
- `tasks/builtin-tasks.ts` modifies `test`, `clean`, compile subtasks, and node subtasks.
- `ProviderExtender` + `FhevmProviderExtender` intercept JSON-RPC methods:
  - `eth_estimateGas`
  - `eth_sendTransaction`
  - `evm_revert`
  - `fhevm_relayer_metadata`
  - `fhevm_relayer_v1_user_decrypt`
  - `fhevm_relayer_v1_public_decrypt`
  - `fhevm_relayer_v1_input_proof`
  - `fhevm_get_clear_text`

## Hardhat v3 Reference Inventory
Requested path in prompt:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present in this checkout)

Resolved local v3 source path:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Top-level listing:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/package.json`
- `/Users/msaug/zama/hardhat/v-next/hardhat/README.md`

Key v3 plugin API files read:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`

v3 API facts relevant to tests:
- Plugins are declarative `HardhatPlugin` objects (`types/plugins.ts`).
- Hook handlers are lazy factories grouped by category (`types/plugins.ts`, `types/hooks.ts`).
- Network hooks for provider interception are in `NetworkHooks` augmentation:
  - `newConnection`
  - `onRequest`
  - `closeConnection`
- Tasks are declarative definitions built with:
  - `task(...).build()`
  - `overrideTask(...).build()`
  - `emptyTask(...).build()`
- `HardhatPluginError` is re-exported from `@nomicfoundation/hardhat-errors` via `hardhat/src/plugins.ts`.

## Mock Utils Inventory (`packages/mock-utils/src/`)
Directory listing:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`
- `packages/mock-utils/src/constants.ts`
- `packages/mock-utils/src/_version.ts`

Key files read for phase-3 testing:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`

Mock-utils capabilities to reuse in tests:
- Relayer method constants/payload contracts for RPC interception assertions.
- Provider detection helpers for mock/hardhat/anvil behavior.
- `MockCoprocessor` + `FhevmDBMap` for deterministic cleartext/proof flows.

## Existing Test Surfaces
v2 tests:
- `packages/hardhat-plugin/test/hardhat-mock-engine/`
- `packages/hardhat-plugin/test/sepolia/`
- `packages/hardhat-plugin/test/unit/`

Current v3 tests:
- `packages/hardhat-plugin-v3/test/index.test.ts`
- `packages/hardhat-plugin-v3/test/error.test.ts`
- `packages/hardhat-plugin-v3/test/task-names.test.ts`
- `packages/hardhat-plugin-v3/test/internal/FhevmEnvironment.test.ts`
- `packages/hardhat-plugin-v3/test/internal/hook-handlers/`

## Phase-3 Mapping: v2 Behavior -> v3 Test Targets

| Area | v2 source | v3 target | Test assertion focus |
|---|---|---|---|
| Plugin registration | `packages/hardhat-plugin/src/index.ts` side-effects | `packages/hardhat-plugin-v3/src/index.ts` declarative plugin | plugin `id`, `dependencies`, `hookHandlers`, task definitions |
| Environment extension | `EnvironmentExtender` + `lazyObject` | `hre.created` hook handler | `hre.fhevm` availability and initialization lifecycle |
| Provider interception | `FhevmProviderExtender.request()` | `network.onRequest` hook handler | method interception parity + pass-through parity |
| Network lifecycle | single wrapped provider in v2 | multiple `NetworkConnection`s in v3 | connection isolation + cleanup through `closeConnection` |
| Task overrides | `task/subtask/scope` in `tasks/*.ts` | `overrideTask/task/emptyTask` + `.build()` | migrated test/node/compile behavior and CLI task wiring |
| Runtime typing | module augmentation in `hardhat/types/runtime` | module augmentation in `hardhat/types/hre` (+ hooks/network types) | compile-time typing and runtime shape parity |

## Validation Commands for Phase 3
- `cd packages/hardhat-plugin-v3 && node --test ./test/**/*.test.ts`
- `cd packages/hardhat-plugin-v3 && npm run check`

## Focused Notes for Implementation Pass
- Start with missing network hook tests (`onRequest`, `newConnection`, `closeConnection`), then task-override tests.
- Use relayer constants from `@fhevm/mock-utils` in assertions to avoid duplicated literals.
- Keep v3 tests in Node native test-runner style (`node:test`) and strict TypeScript typing conventions.
