# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Scope
This pass prepares focused implementation context for PRD phase 4 E2E work. The current status (from latest feedback) is:
- Core decrypt functionality is implemented and validated.
- The five required core scenarios are passing.
- Remaining mandatory PRD gaps are:
1. Operator breadth (only 1 category implemented vs required representative subset).
2. Randomness tests (missing).
3. ConfidentialERC20 smoke test (missing).

## Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- Hardhat v3 references under `/Users/msaug/zama/hardhat/v-next/hardhat/src`

## PRD Requirements for This Pass
From phase 4 sections 4.4, 4.5, 4.6:
- `4.4 FHE Operator Tests`: representative subset across arithmetic, comparison, bitwise, special operators with real encrypt -> compute -> decrypt assertions.
- `4.5 Randomness Tests`: port `Rand` flows including bounded random and snapshot/revert compatibility.
- `4.6 Application-Level Smoke`: one ConfidentialERC20 scenario with encrypted transfer/balance assertions via decrypt.
- Quality gate: no smoke-only encrypted-handle assertions; tests must decrypt and assert clear expected values.

## v2 Plugin Inventory (Reference)
`ls packages/hardhat-plugin/src/`:
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Key v2 wiring from `packages/hardhat-plugin/src/index.ts`:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task registration (`./tasks/builtin-tasks`, `./tasks/fhevm`)

Relevant v2 behavioral files for parity:
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`

## Hardhat v3 Plugin API References
Note: requested `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` is not present in this checkout. Actual path is `/Users/msaug/zama/hardhat/v-next/hardhat/`.

Core plugin and hook APIs:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/hook-manager.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/plugins/resolve-plugin-list.ts`

Network hook extension points:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`

Declarative plugin examples:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/clean/index.ts`

## v2 to v3 Mapping (Implementation Constraint)
- `extendConfig` -> `hookHandlers.config`
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider` and request interception -> `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`)
- side-effect task registration -> declarative `tasks: [task(...).setAction(() => import(...)).build()]`
- error handling -> `HardhatError`/`HardhatPluginError` from `@nomicfoundation/hardhat-errors`

## Mock Utils Surface Used by E2E
Primary exports and internals:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/FhevmType.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/relayer-sdk/relayer/publicDecrypt.ts`
- `packages/mock-utils/src/relayer-sdk/relayer/userDecrypt.ts`

These provide:
- Encrypted input creation (`addBool/add8/add16/add32/add64/add128/addAddress/add256`, `encrypt()`).
- User/public decrypt helpers and EIP-712 signature flow.
- Mock coprocessor event processing and handle cleartext lookup.

## Current v3 E2E Baseline
Current tests in `packages/hardhat-plugin-v3/test/e2e/`:
- Core flow tests present and passing:
  - `aplusb.test.ts`
  - `fhe-counter-public-decrypt.test.ts`
  - `fhe-counter-user-decrypt.test.ts`
  - `test-acl.test.ts`
  - `test-fhe-not-initialized.test.ts`
- Operator coverage currently limited:
  - `operators-add-euint8-euint8.test.ts`
- Missing by PRD:
  - randomness suite (`Rand`)
  - ConfidentialERC20 smoke suite
  - broader operator categories

Fixture contracts currently present:
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/APlusB.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/FHECounterPublicDecrypt.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/FHECounterUserDecrypt.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestACL.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestFHENotInitialized.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestOperatorAdd.sol`

## v2 Port Sources for Remaining Work
Operator references:
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations1.ts` ... `fhevmOperations13.ts`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite1.sol` ... `FHEVMTestSuite7.sol`

Randomness references:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.fixture.ts`
- `packages/hardhat-plugin/contracts/test/internal/Rand.sol`

ConfidentialERC20 references:
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`
- `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## Immediate Implementation Targets
1. Add operator test files covering arithmetic, comparison, bitwise, and special categories using decrypt-and-assert checks.
2. Add randomness E2E tests adapted from `Rand.ts` with decrypt assertions and snapshot/revert validation.
3. Add one ConfidentialERC20 smoke test validating encrypted mint/transfer/balance flows via decrypt.
4. Keep Node 24 test runner compatibility (`node --test ./test/**/*.test.ts`) and strict TS/ESM style constraints.
