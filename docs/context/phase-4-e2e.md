# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Prompt Inputs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## PRD Goals for This Phase
Source: `scripts/smithers-hh-v3/prompts/prd.md` sections 4.4, 4.5, 4.6.

Mandatory E2E pattern for every test:
1. Create encrypted input with real values.
2. Execute FHE operation on-chain.
3. Decrypt result (`userDecryptEuint`/`publicDecryptEuint` or typed variants).
4. Assert decrypted value equals expected clear computation.

Priority scope still required:
- 4.4 Operator coverage: complete operator set per width, including `euint8` and `euint32` suites.
- 4.5 Randomness: port `Rand.sol` + `Rand.ts` behavior (range checks, uniqueness, reverting sub-call case, skipped snapshot test).
- 4.6 Application smoke: port ConfidentialERC20 fixture and tests.

## Requested Listings and Path Notes
- `ls packages/hardhat-plugin/src/` succeeded.
- `ls /Users/msaug/zama/hardhat/v-next/packages/hardhat/` failed (path not present).
- Equivalent local Hardhat v3 package path is:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/`

## v2 Plugin Files (Key References)
From `packages/hardhat-plugin/src/`:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`

### v2 Entry Point Summary
`packages/hardhat-plugin/src/index.ts` wires plugin behavior imperatively:
- imports `@nomicfoundation/hardhat-ethers`
- registers `extendConfig`, `extendEnvironment`, `extendProvider`
- loads task side effects (`./tasks/builtin-tasks`, `./tasks/fhevm`)
- loads type augmentation (`./type-extensions`)

## Hardhat v3 Plugin API References
Reviewed in `/Users/msaug/zama/hardhat/v-next/hardhat/`:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

### v2 -> v3 Mapping Confirmed from Source
- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider`/provider wrapper -> `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`)
- imperative task registration -> declarative `tasks: TaskDefinition[]` with `.build()`
- task builders are exported from `hardhat/config` (`task`, `emptyTask`, `overrideTask`)

## mock-utils Files (E2E-Relevant)
From `packages/mock-utils/src/`:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/coprocessor/CoprocessorEventsHandler.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/utils/math.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`

### mock-utils Capabilities Relevant to 4.4/4.5/4.6
- Coprocessor handler implements operator events including arithmetic, comparison, bitwise, `FheNot`, `FheNeg`, `FheIfThenElse`, `FheRand`, `FheRandBounded`.
- Randomness uses `getRandomBigInt()` (`packages/mock-utils/src/utils/math.ts`) and is already wired through coprocessor events.
- DB tracks randomness counters (`FhevmDBMap.incRand`, `CoprocessorEventsHandler.counterRand` path), so no new mock infra is required for rand test port.
- User/public decrypt flows are already available via `userDecrypt.ts` and runtime APIs exported by `index.ts`.

## v2 Oracle Files for Remaining E2E Work
Core flows (already ported in v3 test dir):
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`

Operators:
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite1.sol`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations1.ts`

Randomness:
- `packages/hardhat-plugin/contracts/test/internal/Rand.sol`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`

ConfidentialERC20:
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/contracts/token/ERC20/ConfidentialERC20.sol`
- `packages/hardhat-plugin/contracts/token/ERC20/extensions/ConfidentialERC20Mintable.sol`
- `packages/hardhat-plugin/contracts/token/ERC20/IConfidentialERC20.sol`
- `packages/hardhat-plugin/contracts/utils/FHEErrors.sol`
- `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## Current v3 Phase-4 Baseline (`packages/hardhat-plugin-v3/test/e2e/`)
Implemented:
- `aplusb.test.ts`
- `fhe-counter-public-decrypt.test.ts`
- `fhe-counter-user-decrypt.test.ts`
- `test-acl.test.ts`
- `test-fhe-not-initialized.test.ts`
- `operators-euint8.test.ts`
- `fixture-project/contracts/TestOperatorsEuint8.sol`

Missing relative to PRD + feedback:
- `euint8` operator set is incomplete (only subset present).
- No `euint32` operator suite (`operators-euint32.test.ts` missing; no euint32 fixture suite contract).
- Randomness suite missing (`rand.test.ts`, fixture `Rand.sol` missing).
- ConfidentialERC20 smoke suite missing (`confidential-erc20.test.ts` and fixture file missing).

## Implementation Notes for Next Pass
1. Keep one consolidated contract and one consolidated test file per width (`euint8`, `euint32`) for operator coverage.
2. Port v2 `Rand.sol` and `Rand.ts` directly into v3 fixture/test harness, preserving uniqueness + bounds assertions and skipped snapshot test.
3. Port ConfidentialERC20 fixture/contracts/tests with OpenZeppelin dependency available in v3 fixture project.
4. Preserve strict decrypt-and-assert validation in every E2E test; avoid encrypted-handle-only assertions.
