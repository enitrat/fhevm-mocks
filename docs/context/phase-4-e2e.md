# Phase 4 Context: E2E Testing ([pass 1/5] phase-4-e2e)

## Scope of This Pass
Collect actionable references for implementing the remaining Phase 4 E2E scope in
`packages/hardhat-plugin-v3`:
- operator coverage expansion (§4.4)
- randomness tests (§4.5)
- ConfidentialERC20 smoke test (§4.6)

This pass is context-only and maps v2 behavior to Hardhat v3 declarative APIs.

## Inputs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`

## PRD Phase-4 E2E Requirements (Extract)
From `scripts/smithers-hh-v3/prompts/prd.md`:
- §4.4 operators: arithmetic (`add/sub/mul/div/rem`), comparison (`eq/ne/ge/gt/le/lt`),
  bitwise (`and/or/xor/shl/shr`), special (`min/max/neg/not/select`)
- §4.5 randomness: `ebool`, `euint8`, `euint16`, `euint32`, `euint64`,
  bounded random, snapshot/revert compatibility
- §4.6 application smoke: ConfidentialERC20 mint/transfer/decrypt

Given workflow feedback, current completion is partial (about 30-35%), with
major gaps in §4.4-§4.6.

## Directory Inventories Requested

### v2 plugin source
Command: `ls -1 packages/hardhat-plugin/src`
- `error.ts`
- `index.ts`
- `internal`
- `task-names.ts`
- `tasks`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 source
Prompt path requested: `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present in local checkout).
Resolved local path: `/Users/msaug/zama/hardhat/v-next/hardhat`

Command: `ls -1 /Users/msaug/zama/hardhat/v-next/hardhat`
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `console.sol`
- `coverage.sol`
- `eslint.config.js`
- `package.json`
- `src`
- `templates`
- `test`
- `tsconfig.json`

### mock-utils source
Command: `ls -1 packages/mock-utils/src`
- `LICENSE`
- `README.md`
- `_cjs`
- `_esm`
- `_types`
- `_version.ts`
- `constants.test.ts`
- `constants.ts`
- `ethers`
- `fhevm`
- `index.ts`
- `package.json`
- `relayer-sdk`
- `tsconfig.build.cjs.tsbuildinfo`
- `tsconfig.build.esm.tsbuildinfo`
- `utils`

## v2 Plugin Entry Point and Behavior
File: `packages/hardhat-plugin/src/index.ts`
- loads `@nomicfoundation/hardhat-ethers` as side effect
- registers v2 imperative extensions:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- registers tasks via side-effect imports:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- loads runtime augmentation via `./type-extensions`

Related v2 files to keep behavior parity:
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`

## Hardhat v3 Plugin API References

### Declarative plugin shape
References:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`

Key points:
- `HardhatPlugin` requires `id`; supports `npmPackage`, `dependencies`,
  `hookHandlers`, `tasks`, `globalOptions`
- production plugin handlers are lazy-loaded factories returning
  `Promise<{ default: HookHandlerCategoryFactory }>`

### Hook categories and network extension
References:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

Key points:
- base hooks include `config` and `hre`; `network` is added via module augmentation
- network hook lifecycle for this plugin migration:
  - `newConnection`
  - `onRequest`
  - `closeConnection`
- v3 supports multiple connections; network-manager example keeps per-connection
  handler state in a `WeakMap`

### Task builder API
References:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`

Key points:
- `task(id, desc)...setAction(async () => import("./task-action.js")).build()`
- `overrideTask(id)...setAction(async () => import("./override.js")).build()`
- `emptyTask(id, desc).build()` for scope/container tasks
- task IDs can be array segments (`["fhevm", "user-decrypt"]`)

### Config/export and errors
References:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`

Key points:
- user config path in v3 uses `defineConfig()` from `hardhat/config`
- plugin error entrypoint re-exports `HardhatPluginError` from
  `@nomicfoundation/hardhat-errors`

## v2 -> v3 API Mapping for fhevm Plugin
- `extendConfig(...)` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment(...)` -> `hookHandlers.hre` (`created`)
- `extendProvider(...)` / `ProviderWrapper` interception -> `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`)
- side-effect task registration -> `tasks: [task(...).build(), overrideTask(...).build()]`
- runtime module augmentation:
  - v2: `declare module "hardhat/types/runtime"`
  - v3: `declare module "hardhat/types/hre"` (+ `hardhat/types/network` as needed)

## mock-utils Surface Relevant to E2E
Primary export:
- `packages/mock-utils/src/index.ts`

Important modules:
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
  - EIP-712 creation + user/public decrypt request flow
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - mock coprocessor event handling and signature generation
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
  - in-memory handle database and random counter tracking
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`
  - relayer RPC helpers (`input-proof`, `user-decrypt`, `public-decrypt`, metadata)
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
  - helper flow for handle+contract validation and typed-data signing

## Implementation Direction for Next Unit
1. Finish operator matrix coverage using existing v3 E2E harness and grouped suites
   per operator category.
2. Port randomness scenarios from v2 `Rand` flow and validate state behavior across
   snapshot/revert.
3. Add a focused ConfidentialERC20 smoke test proving encrypted transfer flow with
   decrypt-based assertions.
4. Keep all tests compatible with Node native runner (`node --test ./test/**/*.test.ts`)
   and strict TypeScript/ESM rules in `hardhat-plugin-v3`.
