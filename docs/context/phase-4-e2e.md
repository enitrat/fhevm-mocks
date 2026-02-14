# Phase 4 Context: E2E Testing (pass 1/5 - phase-4-e2e)

## Goal for This Pass
Create a focused reference for implementing the remaining Hardhat v3 E2E scope in
`packages/hardhat-plugin-v3`.

Based on `scripts/smithers-hh-v3/prompts/prd.md` (phase 4.4 to 4.6), remaining work is:
- Operator coverage expansion:
  - Comparison: `eq`, `ne`, `ge`, `gt`, `le`, `lt`
  - Bitwise: `and`, `or`, `xor`, `shl`, `shr`
  - Special: `min`, `max`, `neg`, `not`, `select`
- Randomness coverage from v2 `Rand.ts`:
  - `ebool`, `euint8`, `euint16`, `euint32`, `euint64`
  - bounded random generation
  - snapshot/revert compatibility
- Application smoke test:
  - `ConfidentialERC20` mint, encrypted transfer, decrypt-verified balance checks

Previous workflow feedback says phase 4 is roughly 30% complete. Arithmetic operators are done, comparison is partial, and bitwise/special/randomness/ConfidentialERC20 are still missing.

## Inputs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-mocha/src/index.ts`

## Requested Directory Listings

### v2 plugin source (`ls packages/hardhat-plugin/src`)
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

### Hardhat v3 source listing
The requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat` is not present in this checkout.
The actual package path is `/Users/msaug/zama/hardhat/v-next/hardhat`.

Key entries (`ls /Users/msaug/zama/hardhat/v-next/hardhat`):
- `/Users/msaug/zama/hardhat/v-next/hardhat/package.json`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/templates/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/test/`

### mock-utils source (`packages/mock-utils/src`)
Primary folders/files relevant to plugin E2E:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/fhevm/coprocessor/`
- `packages/mock-utils/src/fhevm/db/`
- `packages/mock-utils/src/fhevm/relayer/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

## v2 Plugin Entry Point Summary
From `packages/hardhat-plugin/src/index.ts`:
- Imports `@nomicfoundation/hardhat-ethers` as a side-effect dependency.
- Registers imperative v2 extension points:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Registers tasks via side-effect imports:
  - `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
  - `packages/hardhat-plugin/src/tasks/fhevm.ts`
- Loads HRE type augmentation:
  - `packages/hardhat-plugin/src/type-extensions.ts`

## Hardhat v3 Declarative API Mapping (for fhevm)

### Plugin object shape
References:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`

Mapping:
- v2 side-effect registration -> v3 `HardhatPlugin` default export
- v2 runtime registration order -> v3 `hookHandlers` + `tasks` declarative arrays

### Config and HRE hooks
References:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`

Mapping:
- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment` -> `hookHandlers.hre.created`

### Network/provider interception hooks
References:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`

Mapping:
- `extendProvider`/`ProviderWrapper.request` -> `hookHandlers.network.onRequest`
- Provider setup/teardown -> `hookHandlers.network.newConnection` + `closeConnection`
- Multi-connection support in v3 should keep per-connection state keyed by `NetworkConnection` (WeakMap pattern used by built-in network-manager)

### Task builder API
References:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`

Mapping:
- v2 `task(...).setAction(fn)` -> v3 `task(...).setAction(() => import("./action.js")).build()`
- v2 task overrides -> v3 `overrideTask(...).setAction(() => import("./override.js")).build()`
- scope task/group -> v3 `emptyTask(...).build()`

## v2 Test Sources to Port for Remaining Phase 4

### Operator source set (v2)
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations1.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations2.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations3.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations4.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations5.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations6.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations7.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations8.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations9.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations10.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations11.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations12.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations13.ts`

### Randomness source set (v2)
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.fixture.ts`

### ConfidentialERC20 smoke source (v2)
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`

## Current v3 E2E Coverage Snapshot (from existing files)
Under `packages/hardhat-plugin-v3/test/e2e/`:
- Core flow tests are present: `aplusb`, user/public decrypt, ACL, not-initialized
- Arithmetic operators present: `add`, `sub`, `mul`, `div`, `rem`
- Comparison currently includes `eq` only
- No bitwise operator test files yet
- No special operator test files yet
- No randomness test files yet
- No ConfidentialERC20 smoke test yet

## mock-utils Capabilities Relevant to Remaining Work
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - Event-driven mock coprocessor processing + input-proof signature generation
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
  - In-memory handle DB and random counter state (useful for randomness assertions)
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`
  - Relayer RPC method shims: input-proof, user/public decrypt, metadata
- `packages/mock-utils/src/index.ts`
  - Consolidated exports for relayer/helpers/contracts/types used by tests

## Implementation Guidance for Next Smallest Unit
Next smallest unit from workflow feedback: implement comparison `ne` E2E test in v3.

Suggested immediate target:
- Add `packages/hardhat-plugin-v3/test/e2e/operators-comparison-ne.test.ts`
- Reuse existing helper:
  - `packages/hardhat-plugin-v3/test/e2e/operators-comparison-helpers.ts`
- Mirror style and structure of existing:
  - `packages/hardhat-plugin-v3/test/e2e/operators-comparison-eq.test.ts`

Then continue comparison suite (`ge`, `gt`, `le`, `lt`), followed by bitwise, special, randomness, and ConfidentialERC20 smoke.
