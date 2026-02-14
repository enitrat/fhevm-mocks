# Phase 4 E2E Context (pass 1/5 - phase-4-e2e)

## Scope and Goal

This pass collects implementation context for PRD phase 4 (README + E2E), with
focus on the open E2E items:

- 4.3 Core flow validation (APlusB, public/user decrypt, ACL, init guard)
- 4.4 Operator coverage (arithmetic, comparison, bitwise, special)
- 4.5 Randomness tests
- 4.6 ConfidentialERC20 smoke

The key PRD requirement is explicit: E2E must validate real FHE computation via
`createEncryptedInput` -> contract FHE ops -> `userDecryptEuint/publicDecryptEuint`
assertions, not encrypted-handle smoke checks.

## Inputs Read

- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## Requested Source Listings

### v2 plugin source (`packages/hardhat-plugin/src`)

`ls packages/hardhat-plugin/src`:

- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Additional full tree read with `fd . packages/hardhat-plugin/src` captured:

- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

### Hardhat v3 source

The requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat` does not
exist in this checkout. The equivalent local v3 source is:

- `/Users/msaug/zama/hardhat/v-next/hardhat`

Top-level listing read:

- `/Users/msaug/zama/hardhat/v-next/hardhat/package.json`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src`
- `/Users/msaug/zama/hardhat/v-next/hardhat/templates`
- `/Users/msaug/zama/hardhat/v-next/hardhat/test`

### mock-utils source (`packages/mock-utils/src`)

`fd . packages/mock-utils/src` includes:

- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/relayer/*`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/ethers/hardhat.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`

## v2 Entry Point and Runtime Shape

### v2 plugin entry (`packages/hardhat-plugin/src/index.ts`)

v2 uses imperative plugin APIs:

- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- task registration via side-effect imports:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`

### v2 HRE extension (`packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`)

- Uses `lazyObject` to instantiate `FhevmEnvironment`
- Exposes `env.fhevm` lazily from `fhevmContext`

### v2 provider interception (`packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`)

Intercepted methods include:

- `eth_estimateGas`
- `eth_sendTransaction`
- `evm_revert`
- `fhevm_relayer_metadata`
- `fhevm_relayer_v1_user_decrypt`
- `fhevm_relayer_v1_public_decrypt`
- `fhevm_relayer_v1_input_proof`
- `fhevm_get_clear_text`

This is the behavior that must map to Hardhat v3 network hooks.

## Hardhat v3 API References (authoritative local source)

Core plugin API and hook/task model:

- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`

Built-in declarative plugin examples:

- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity/index.ts`

## v2 -> v3 Mapping (for E2E-relevant behavior)

- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider` + `ProviderWrapper.request` -> `hookHandlers.network` (`newConnection`, `closeConnection`, `onRequest`)
- side-effect tasks -> declarative `tasks: [task(...).build(), overrideTask(...).build()]`
- task scopes -> `emptyTask(["scope"]).build()` plus subtask IDs
- `HardhatPluginError` import -> `@nomicfoundation/hardhat-errors`

## v2 E2E Source of Truth for Real FHE Assertions

Core internal tests (priority port targets):

- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.fixture.ts`

Relevant v2 contracts using real FHE ops:

- `packages/hardhat-plugin/contracts/test/doc-examples/AplusB.sol`
- `packages/hardhat-plugin/contracts/test/internal/FHECounterPublicDecrypt.sol`
- `packages/hardhat-plugin/contracts/test/internal/FHECounterUserDecrypt.sol`
- `packages/hardhat-plugin/contracts/test/internal/TestACL.sol`
- `packages/hardhat-plugin/contracts/test/internal/TestFHENotInitialized.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite1.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite2.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite3.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite4.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite5.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite6.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite7.sol`

Representative v2 operator test corpus:

- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations1.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations7.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations13.ts`

These tests use:

- `hre.fhevm.createEncryptedInput(...)`
- contract methods that call `FHE.fromExternal(...)` + `FHE.add/eq/...`
- decryption assertions via `hre.fhevm.debugger.decryptEuint(...)` and/or
  `hre.fhevm.userDecryptEuint(...)`

## Current v3 E2E Snapshot (from feedback + file scan)

Current v3 e2e files:

- `packages/hardhat-plugin-v3/test/e2e/aplusb.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-user-decrypt.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/test-acl.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/test-fhe-not-initialized.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/operators-*.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestOperatorArithmetic.sol`

Critical issue called out in prior feedback:

- operator fixture contracts use plaintext arithmetic over `bytes32`, not
  `FHE.fromExternal` + FHE operators
- tests asserting `BigInt(encryptedResult) === 0n` are smoke-only and do not
  validate mock coprocessor computation

## mock-utils Capabilities for Phase 4

Use these APIs as the computation/decrypt backbone:

- `packages/mock-utils/src/index.ts`
  - exports `FhevmType`, `MockCoprocessor`, `MockFhevmInstance`, relayer helpers
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - processes coprocessor events and resolves clear values from DB
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
  - `createEncryptedInput`, EIP-712 generation, user/public decrypt paths
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
  - user decrypt helper flow and signature construction
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
  - deterministic in-memory DB useful for snapshot/revert randomness checks

## Phase 4 Quality Gate Checklist

- no E2E test that only checks encrypted handle equals `0`
- every operator/core-flow/randomness/app test performs decrypt-and-assert
- fixture contracts for operators use `@fhevm/solidity/lib/FHE.sol`
- fixture contracts call `FHE.fromExternal(...)` then FHE operator methods
- decryption assertions validate concrete expected values (for example `203`)

## Recommended Next Unit (after this context pass)

1. Audit and remove broken operator fixtures/tests in `test/e2e/operators-*`
2. Port operator contracts from v2 `contracts/operators/FHEVMTestSuite*.sol`
3. Rebuild operator tests with encrypted inputs + decrypt assertions
4. Implement missing 4.5 randomness and 4.6 ConfidentialERC20 tests
