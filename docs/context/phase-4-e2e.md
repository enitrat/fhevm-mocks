# Phase 4 Context: E2E Testing ([pass 1/5] phase-4-e2e)

## Scope
This document captures implementation context for **Phase 4: Documentation & E2E Tests** from:
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- v2 plugin source under `packages/hardhat-plugin/src/`
- Hardhat v3 source under `/Users/msaug/zama/hardhat/v-next/hardhat/`
- mock utilities under `packages/mock-utils/src/`
- existing v2 and v3 E2E test suites

## PRD Phase 4 Goals and Required Deliverables
Source: `scripts/smithers-hh-v3/prompts/prd.md` (§4.1-§4.7).

Required for completion:
- README for `packages/hardhat-plugin-v3/`
- E2E harness under `packages/hardhat-plugin-v3/test/e2e/`
- 5 core flow scenarios:
  - APlusB
  - FHECounter public decrypt
  - FHECounter user decrypt
  - ACL enforcement
  - not-initialized (`assertCoprocessorInitialized`)
- Operator subset tests (arithmetic, comparison, bitwise, special)
- Randomness tests
- One application-level smoke test (`ConfidentialERC20`)
- Dependencies remain minimal and intentional

Prior feedback for this pass:
- 97 tests pass, typecheck clean.
- 3 of 8 deliverables are complete.
- Core flow is incomplete: missing ACL + not-initialized.
- Operator, randomness, and app smoke tests are absent.

## Directory Listings Requested

### v2 plugin (`ls -la packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal/`
- `task-names.ts`
- `tasks/`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 package (`ls -la /Users/msaug/zama/hardhat/v-next/hardhat`)
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` does not exist in this checkout.
Resolved package path is `/Users/msaug/zama/hardhat/v-next/hardhat/` with:
- `src/`, `test/`, `templates/`
- `package.json`, `README.md`, `CHANGELOG.md`, etc.

## v2 Plugin Entry and Integration Surface

### Entry point
File: `packages/hardhat-plugin/src/index.ts`
- Imports `@nomicfoundation/hardhat-ethers` (side effect).
- Registers v2 imperative APIs:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Loads tasks via side effects:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- Loads runtime type extension via `./type-extensions`.

### Key v2 integration files
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
  - Creates singleton `fhevmContext`.
  - Uses `lazyObject` to attach `env.fhevm`.
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
  - Wraps provider with `FhevmProviderExtender`.
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
  - Intercepts:
    - `eth_estimateGas` (120% multiplier)
    - `eth_sendTransaction` (error mutation)
    - `evm_revert`
    - relayer RPC methods and `fhevm_get_clear_text`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
  - Overrides/extends test/node/compile/clean task flow.
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
  - Defines `fhevm` scope tasks:
    - `setup`, `install-solidity`, `user-decrypt`, `public-decrypt`, `check-fhevm-compatibility`, `resolve-fhevm-config`.

## Hardhat v3 API References (Source of Truth)

### Plugin and hooks
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`

Important facts:
- Plugin is declarative `HardhatPlugin` object.
- `hookHandlers` entries are lazy factories returning `{ default: async () => Partial<...Hooks> }`.
- `network` hook category (added by network-manager) provides:
  - `newConnection`
  - `onRequest`
  - `closeConnection`

### Task API
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`

Important facts:
- Use declarative builders from `task`, `emptyTask`, `overrideTask`.
- Task IDs can be `string | string[]`.
- Actions are lazy-loaded (`setAction(async () => import("./task-action.js"))`).
- Final task definitions are `.build()` outputs in plugin `tasks: []`.

### Network hook implementation example
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

Important fact:
- Request interception is implemented in `onRequest` (v3 replacement for v2 provider wrapper overrides).

## v2 -> v3 Mapping (Phase-4 relevant)
- `extendConfig` -> `hookHandlers.config`
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider` + `ProviderWrapper` -> `hookHandlers.network.onRequest` (+ connection lifecycle hooks)
- Side-effect task registration -> declarative task definitions in plugin object
- v2 runtime augmentation (`hardhat/types/runtime`) -> v3 augmentation (`hardhat/types/hre`)
- plugin errors from `hardhat/plugins` -> `@nomicfoundation/hardhat-errors`

## Mock Utils Files Relevant to E2E

Primary export surface:
- `packages/mock-utils/src/index.ts`

Key modules used by plugin and tests:
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
  - EIP-712 generation, user/public decrypt verification helpers.
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
  - Relayer RPC method names consumed by provider/network interception.
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - Mock coprocessor event flow and handle-state behavior.
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
  - Mock provider detection and chain-mode support.

## v2 E2E Source Files to Port for Phase 4

### Core flow scenarios (PRD §4.3)
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
  - Encrypt `a` and `b`, compute, user decrypt expects `203`.
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
  - Public decrypt flow, multiple decrypt calls, negative decryptability case.
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
  - User decrypt + EIP-712 signature path + multi-handle decrypt.
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
  - ACL signer enforcement and authorized/unauthorized behavior.
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`
  - `assertCoprocessorInitialized` rejects for uninitialized contracts.

Required contract fixtures for missing core tests:
- `packages/hardhat-plugin/contracts/test/internal/TestACL.sol`
- `packages/hardhat-plugin/contracts/test/internal/TestFHENotInitialized.sol`

### Randomness (PRD §4.5)
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/contracts/test/internal/Rand.sol`

### Operator subset (PRD §4.4)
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

### App-level smoke (PRD §4.6)
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## Current v3 Phase-4 Baseline

Existing phase-4 artifacts in v3 package:
- README exists: `packages/hardhat-plugin-v3/README.md`
- E2E harness exists: `packages/hardhat-plugin-v3/test/e2e/`
- Existing core-flow tests:
  - `packages/hardhat-plugin-v3/test/e2e/aplusb.test.ts`
  - `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts`
  - `packages/hardhat-plugin-v3/test/e2e/fhe-counter-user-decrypt.test.ts`

Current known missing deliverables vs PRD:
- Missing core-flow tests:
  - ACL (`TestACL` equivalent)
  - not-initialized (`TestFHENotInitialized` equivalent)
- Missing operator subset tests
- Missing randomness tests
- Missing application-level smoke test (`ConfidentialERC20` equivalent)

## Immediate Next Smallest Unit
Implement missing core-flow ACL scenario first (PRD §4.3), because:
- It is explicitly required and currently missing.
- It exercises signer authorization and decrypt permission paths that are not covered by current 3/5 core tests.
- It reduces highest remaining risk before broader operator/randomness ports.
