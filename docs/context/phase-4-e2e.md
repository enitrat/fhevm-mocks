# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Inputs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/` (full inventory)
- `/Users/msaug/zama/hardhat/v-next/hardhat/` (Hardhat v3 source; requested `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` does not exist locally)
- `packages/mock-utils/src/` (full inventory + key files)
- v2 E2E references under `packages/hardhat-plugin/test/hardhat-mock-engine/`
- v2 fixture contracts under `packages/hardhat-plugin/contracts/`
- current v3 E2E harness under `packages/hardhat-plugin-v3/test/e2e/`

## PRD Phase 4 Focus (pass 1/5)
From `scripts/smithers-hh-v3/prompts/prd.md`:
- Core E2E rule: tests must validate `encrypt -> on-chain FHE compute -> decrypt -> assert clear result`.
- High-priority suites: `AplusB`, `FHECounterPublicDecrypt`, `FHECounterUserDecrypt`, `TestACL`, `TestFHENotInitialized`.
- Operator coverage must be consolidated and decrypt/assert based.
- Remaining Phase 4 sections explicitly include:
  - `4.5 Randomness Tests (Priority: MEDIUM)`
  - `4.6 Application-Level Smoke Test (Priority: LOW)` using ConfidentialERC20.

Per current review feedback, still in-scope deliverables:
- randomness suite (`Rand`) is required.
- ConfidentialERC20 smoke suite is required.
- euint32 operator-width coverage is required.
- 7 missing euint8 operators are required.

## Requested Directory Listings

### v2 plugin source (`ls packages/hardhat-plugin/src/`)
- `error.ts`
- `index.ts`
- `internal/`
- `task-names.ts`
- `tasks/`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 source
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat/`: not present.
Resolved local reference root:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`

## v2 Entry Point Baseline
Source: `packages/hardhat-plugin/src/index.ts`

The v2 plugin is imperative:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- task registration by side-effect imports (`./tasks/builtin-tasks`, `./tasks/fhevm`)
- HRE type augmentation import (`./type-extensions`)

This is the direct migration baseline for v3 declarative plugin wiring.

## Hardhat v2 -> v3 API Mapping (validated with HH v3 source)

| v2 plugin API | v3 API |
|---|---|
| `extendConfig` | `hookHandlers.config` with `extendUserConfig`, `validateUserConfig`, `resolveUserConfig` |
| `extendEnvironment` | `hookHandlers.hre.created` |
| `extendProvider` / provider wrapper interception | `hookHandlers.network` with `newConnection`, `onRequest`, `closeConnection` |
| side-effect task registration | plugin `tasks: TaskDefinition[]` |
| `task(...).setAction(...)` | `task(...).setAction(...).build()` |
| builtin override | `overrideTask(...).setAction(...).build()` |

Hardhat v3 reference files used:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/task-manager.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/plugins/resolve-plugin-list.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`

## v2 Source Files Relevant to Phase 4
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`

Phase 4 v2 E2E reference tests:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`

Phase 4 v2 contract references:
- `packages/hardhat-plugin/contracts/test/internal/Rand.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite1.sol`
- `packages/hardhat-plugin/contracts/token/ERC20/ConfidentialERC20.sol`
- `packages/hardhat-plugin/contracts/token/ERC20/extensions/ConfidentialERC20Mintable.sol`
- `packages/hardhat-plugin/contracts/token/ERC20/IConfidentialERC20.sol`
- `packages/hardhat-plugin/contracts/utils/FHEErrors.sol`
- `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## Mock Utils: E2E-Critical Capabilities

Key files read:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/CoprocessorEventsHandler.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/utils/math.ts`
- `packages/mock-utils/src/relayer-sdk/relayer/publicDecrypt.ts`
- `packages/mock-utils/src/relayer-sdk/relayer/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`
- `packages/mock-utils/src/fhevm/FhevmType.ts`

Confirmed API/behavior needed for Phase 4:
- encrypted input generation: `createEncryptedInput(...).add8/add16/add32/add64/add128/add256/addBool(...).encrypt()`.
- decrypt flows:
  - user decrypt (`userDecryptEuint`, `userDecrypt` + EIP-712)
  - public decrypt (`publicDecrypt`, `publicDecryptEuint`).
- randomness path already implemented in mock engine:
  - `CoprocessorEventsHandler` handles `FheRand`/`FheRandBounded`.
  - random generation helper `getRandomBigInt`.
  - rand counters in `FhevmDBMap`.

## Current v3 E2E Harness (for incremental work)

Present and already in good state:
- `packages/hardhat-plugin-v3/test/e2e/aplusb.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-user-decrypt.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/test-acl.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/test-fhe-not-initialized.test.ts`
- harness/utilities:
  - `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.ts`
  - `packages/hardhat-plugin-v3/test/e2e/mock-fhevm-infrastructure.ts`
  - `packages/hardhat-plugin-v3/test/e2e/scenario-helpers.ts`
  - `packages/hardhat-plugin-v3/test/e2e/operator-test-definition.ts`
  - `packages/hardhat-plugin-v3/test/e2e/operator-scenarios.ts`

Partially covered operator suite:
- `packages/hardhat-plugin-v3/test/e2e/operators-euint8.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestOperatorsEuint8.sol`

Gaps matching PRD/review feedback:
- no `rand.test.ts` + no `Rand.sol` fixture yet.
- no ConfidentialERC20 fixture/test port yet.
- no euint32 operator suite yet.
- euint8 operator suite is missing the full required set (7 operators still absent per review feedback).

## Implementation Guardrails for Remaining Phase 4 Work
- Every E2E assertion must be on decrypted clear values, not on raw encrypted handles.
- Keep operator tests consolidated by type width (single contract + single test per width).
- Reuse current v3 node:test harness and helper modules.
- Prefer direct v2 fixture/test ports for randomness and ConfidentialERC20, adapting only runtime/test-runner differences.
