# Phase 4 Context: E2E Testing (pass 1/5 - phase-4-e2e)

## Phase Goal (PRD 4.4-4.6)
This pass captures implementation context for remaining phase-4 E2E work in
`packages/hardhat-plugin-v3`.

From `scripts/smithers-hh-v3/prompts/prd.md`, the remaining deliverables are:
- 4.4 operator coverage expansion (comparison + bitwise + special operators)
- 4.5 randomness tests (including bounded random and snapshot/revert behavior)
- 4.6 ConfidentialERC20 smoke test

Updated status from workflow feedback:
- Phase 4 is approximately 40% complete.
- 4.1 README: complete.
- 4.2 E2E infrastructure: complete.
- 4.3 core FHE flow tests: complete.
- 4.4 operator coverage: ~35% complete (8/21 operators implemented).
- 4.5 randomness: 0% complete.
- 4.6 ConfidentialERC20: 0% complete.
- Next smallest unit: implement `gt`.

## Inputs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/mock-utils/src/README.md`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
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
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`

## Requested Listings

### v2 plugin source
`ls packages/hardhat-plugin/src`:
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

### Hardhat v3 source
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat` is not present.
Current checkout path is `/Users/msaug/zama/hardhat/v-next/hardhat`.

`ls /Users/msaug/zama/hardhat/v-next/hardhat`:
- `/Users/msaug/zama/hardhat/v-next/hardhat/package.json`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/templates/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/test/`

### mock-utils source
`ls packages/mock-utils/src`:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

## v2 -> v3 API Mapping for Migration Work

### Plugin entrypoint
- v2 entrypoint (`packages/hardhat-plugin/src/index.ts`) uses imperative APIs:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
  - side-effect task imports
- v3 entrypoint should be declarative `HardhatPlugin` default export:
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
  - examples: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`, `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`

### Config/HRE/Network hooks
- Config hooks:
  - v2 `extendConfig` -> v3 `config.extendUserConfig/validateUserConfig/resolveUserConfig`
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- HRE hook:
  - v2 `extendEnvironment` -> v3 `hre.created`
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- Provider interception:
  - v2 `extendProvider` + `ProviderWrapper.request` -> v3 `network.onRequest` (+ `newConnection` / `closeConnection`)
  - references:
    - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
    - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
    - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`

### Task definition API
- v2 task override style in `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- v3 task builders:
  - `task(...).setAction(() => import("./action.js")).build()`
  - `overrideTask(...).setAction(() => import("./override.js")).build()`
  - `emptyTask(...).build()`
- references:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`

## v2 E2E Sources for Remaining Port

### Operators (source corpus)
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

### Randomness
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.fixture.ts`

### ConfidentialERC20 smoke
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`

## Current v3 E2E Coverage Snapshot
From `packages/hardhat-plugin-v3/test/e2e`:
- Core flow completed:
  - `aplusb.test.ts`
  - `fhe-counter-public-decrypt.test.ts`
  - `fhe-counter-user-decrypt.test.ts`
  - `test-acl.test.ts`
  - `test-fhe-not-initialized.test.ts`
- Operators implemented (8):
  - arithmetic: `add`, `sub`, `mul`, `div`, `rem`
  - comparison: `eq`, `ne`, `ge`
- Missing operators:
  - comparison: `gt`, `le`, `lt`
  - bitwise: `and`, `or`, `xor`, `shl`, `shr`
  - special: `min`, `max`, `neg`, `not`, `select`
- Missing suites:
  - randomness suite (PRD 4.5)
  - ConfidentialERC20 smoke suite (PRD 4.6)

## mock-utils Capabilities to Reuse
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - event processing and signature generation for relayer-compatible proofs
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
  - in-memory DB and deterministic state useful for snapshot/revert tests
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`
  - mock relayer RPC methods used by provider hooks/tests
- `packages/mock-utils/src/index.ts`
  - stable export surface for contracts/relayer/utils imports in E2E tests

## Next Smallest Unit
Implement `gt` operator test next in
`packages/hardhat-plugin-v3/test/e2e/operators-comparison-gt.test.ts`,
mirroring helper usage from
`packages/hardhat-plugin-v3/test/e2e/operators-comparison-helpers.ts`.
