# Phase 4 Context: E2E Testing ([pass 1/5] phase-4-e2e)

## Scope and Inputs
This pass gathers focused implementation context for PRD phase 4 E2E work from:
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/` (v2 behavior reference)
- `/Users/msaug/zama/hardhat/v-next/hardhat/` (Hardhat v3 source of truth)
- `packages/mock-utils/src/` (shared mock engine utilities)
- `packages/hardhat-plugin-v3/test/e2e/` (current v3 E2E baseline)

## PRD Phase-4 Goals (What Must Exist)
From `scripts/smithers-hh-v3/prompts/prd.md` §4.1-§4.7:
- README for v3 plugin
- E2E harness in `test/e2e`
- Core flow tests (APlusB, public decrypt, user decrypt, ACL, not-initialized)
- Operator subset tests
- Randomness tests
- One app-level smoke test (`ConfidentialERC20`)
- Minimal/intentional dependency set

Current status from prior feedback in this pass:
- Typecheck and tests pass (`99/99`)
- Core flow E2E scenarios are complete
- Remaining missing deliverable categories:
  - Operator subset tests (§4.4)
  - Randomness tests (§4.5)
  - ConfidentialERC20 smoke test (§4.6)

## Requested Directory Listings

### v2 plugin (`ls packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal/`
- `task-names.ts`
- `tasks/`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 package
Prompt path `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` is not present in this checkout.
Resolved path is `/Users/msaug/zama/hardhat/v-next/hardhat/` with:
- `src/`, `test/`, `templates/`
- `package.json`, `README.md`, `CHANGELOG.md`, etc.

### mock-utils (`ls packages/mock-utils/src`)
Top-level modules:
- `ethers/`, `fhevm/`, `relayer-sdk/`, `utils/`
- `index.ts`, `constants.ts`, `_version.ts`

## v2 Plugin Entry Point (Reference Behavior)
File: `packages/hardhat-plugin/src/index.ts`
- Side-effect imports `@nomicfoundation/hardhat-ethers`
- Uses imperative v2 extension API:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Registers tasks via side effects:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- Loads module augmentation via `./type-extensions`

Key v2 files for migration parity:
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

## Hardhat v3 API Reference Files (Authoritative)

Core plugin model:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`

Network hook category and examples:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`

Task declaration patterns:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`

Error surface:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
  - re-exports `HardhatPluginError` from `@nomicfoundation/hardhat-errors`

## v2 -> v3 API Mapping (Phase-4 Relevant)
- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider`/`ProviderWrapper` -> `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`)
- imperative task registration -> declarative `tasks: [ ...task().build(), ...overrideTask().build() ]`
- `hardhat/types/runtime` augmentation -> `hardhat/types/hre` (and `types/network` when needed)
- `hardhat/plugins` errors -> `@nomicfoundation/hardhat-errors`

## mock-utils Context for E2E Work
Primary export surface:
- `packages/mock-utils/src/index.ts`

Key modules for remaining phase-4 deliverables:
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - mock execution/event pipeline used by operator and randomness behavior
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
  - RPC method constants:
    - `fhevm_relayer_metadata`
    - `fhevm_relayer_v1_public_decrypt`
    - `fhevm_relayer_v1_user_decrypt`
    - `fhevm_relayer_v1_input_proof`
    - `fhevm_getClearText`
    - `fhevm_createDecryptionSignatures`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
  - user decrypt request shaping and EIP-712 signature flow
- `packages/mock-utils/src/fhevm/FhevmType.ts`
- `packages/mock-utils/src/fhevm/contracts/`

## Current v3 E2E Baseline
Present in `packages/hardhat-plugin-v3/test/e2e/`:
- Core flow tests:
  - `aplusb.test.ts`
  - `fhe-counter-public-decrypt.test.ts`
  - `fhe-counter-user-decrypt.test.ts`
  - `test-acl.test.ts`
  - `test-fhe-not-initialized.test.ts`
- Harness/support:
  - `scenario-helpers.ts`
  - `encrypted-input-builder.ts`
  - `fixture-config-path.test.ts`
  - `hre-bootstrap.test.ts`
- Fixture contracts include:
  - `fixture-project/contracts/APlusB.sol`
  - `fixture-project/contracts/FHECounterPublicDecrypt.sol`
  - `fixture-project/contracts/FHECounterUserDecrypt.sol`
  - `fixture-project/contracts/TestACL.sol`
  - `fixture-project/contracts/TestFHENotInitialized.sol`

## Remaining Deliverables to Implement
From PRD §4 and current feedback, the missing categories are:
- Operator subset tests (§4.4)
  - arithmetic: `add/sub/mul/div/rem` on representative widths
  - comparison: `eq/ne/ge/gt/le/lt`
  - bitwise: `and/or/xor/shl/shr`
  - special: `min/max/neg/not/select`
- Randomness tests (§4.5)
  - `ebool`, `euint8`, `euint16`, `euint32`, `euint64`
  - bounded random
  - snapshot/revert behavior
- App smoke test (§4.6)
  - ConfidentialERC20 mint/transfer/decrypt balance flow

v2 sources to port from:
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/contracts/test/internal/Rand.sol`
- `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## Next Smallest Unit
Implement the first operator-subset E2E scenario (arithmetic path), then expand category-by-category to satisfy PRD §4.4 before moving to randomness and ConfidentialERC20 smoke.
