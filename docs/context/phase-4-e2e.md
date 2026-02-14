# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Scope and Goal (from PRD)
Source: `scripts/smithers-hh-v3/prompts/prd.md` (Phase 4 sections 4.2-4.8).

Phase 4 requires end-to-end validation of the v3 plugin on real Hardhat v3 network connections, not smoke checks. Mandatory test shape for every E2E case:
1. Build encrypted inputs with real values.
2. Execute FHE operation on-chain.
3. Decrypt via `userDecryptEuint()` / `publicDecryptEuint()` (or typed variants).
4. Assert clear result equals expected computation.

High-priority remaining scope:
- Consolidate operator tests/contracts into per-width suites (not per-operator files).
- Add missing operators and multi-width coverage.
- Port randomness suite (`Rand`) with range + uniqueness assertions.
- Port one application-level suite (`ConfidentialERC20`).

## Prompt Reference Docs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Source Inventory (`packages/hardhat-plugin/src/`)
Directory listing captured with `ls` + `fd`:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`

### v2 entrypoint behavior (`packages/hardhat-plugin/src/index.ts`)
- Imports `@nomicfoundation/hardhat-ethers`.
- Registers imperative extenders:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Loads side-effect task modules:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- Loads runtime type augmentations via `./type-extensions`.

This is the v2 baseline to preserve functionally, while translating to v3 declarative plugin APIs.

## Hardhat v3 Source Inventory and API References
Requested prompt path:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` (not present locally)

Observed local v3 path:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`

Key files reviewed for declarative plugin API and hooks:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/clean/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`

Also reviewed for network hook extension usage:
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/type-extensions.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/internal/hook-handlers/network.ts`

### Confirmed v2 -> v3 API mapping
- v2 imperative extenders -> v3 `HardhatPlugin` object (`id`, `npmPackage`, `hookHandlers`, `tasks`, optional `dependencies`).
- v2 `extendConfig` -> v3 `config` hook handlers (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`).
- v2 `extendEnvironment` -> v3 `hre.created`.
- v2 provider wrapper interception -> v3 `network` hooks (`newConnection`, `onRequest`, `closeConnection`).
- v2 side-effect task registration -> v3 task definitions in `tasks: [...]` using `.build()` from builders.
- v3 task builders (from `internal/core/config.ts`): `task`, `overrideTask`, `emptyTask`.
- plugin/runtime errors: `HardhatPluginError` exported from `hardhat/src/plugins.ts` (backed by `@nomicfoundation/hardhat-errors`).

## Mock Utils References (`packages/mock-utils/src/`)
Directory listing captured with `ls` + `fd`; E2E-relevant files reviewed:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/coprocessor/CoprocessorEventsHandler.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/utils/math.ts`

### Relevant mock capabilities for phase-4 E2E
- Input building: `MockRelayerEncryptedInput` supports `.addBool/.add8/.add16/.add32/.add64/.add128/.add256/.addAddress` then `.encrypt()`.
- Runtime decrypt helpers: typed and raw user/public decrypt flows exposed via `MockFhevmInstance` and `userDecrypt` helpers.
- Coprocessor event processing: `MockCoprocessor` + event handler stack used to materialize clear values from encrypted handles.
- Randomness support exists in shared mock infrastructure (`CoprocessorEventsHandler`, DB rand counters, math helpers), so randomness E2E is primarily a test porting task.

## v2 E2E Oracle Files to Port/Adapt
Core flows:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`

Randomness:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/contracts/test/internal/Rand.sol`

Operators:
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations1.ts`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite1.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite2.sol`
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite3.sol`

Application-level smoke:
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`
- `packages/hardhat-plugin/contracts/token/ERC20/ConfidentialERC20.sol`
- `packages/hardhat-plugin/contracts/token/ERC20/extensions/ConfidentialERC20Mintable.sol`
- `packages/hardhat-plugin/contracts/token/ERC20/IConfidentialERC20.sol`
- `packages/hardhat-plugin/contracts/utils/FHEErrors.sol`
- `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## Current v3 E2E Baseline Observed (`packages/hardhat-plugin-v3/test/e2e/`)
Already present and aligned with decrypt-and-assert core flow intent:
- `aplusb.test.ts`
- `fhe-counter-public-decrypt.test.ts`
- `fhe-counter-user-decrypt.test.ts`
- `test-acl.test.ts`
- `test-fhe-not-initialized.test.ts`

Gap confirmed against PRD scope:
- Operator tests/contracts are still per-operator (`TestOperator*.sol`, `operators-*.test.ts`) and must be consolidated by width.
- No randomness E2E suite yet (`rand.test.ts` + `fixture-project/contracts/Rand.sol` missing).
- No application-level ConfidentialERC20 smoke suite yet.
- Multi-width operator coverage (euint32/euint64 paths) still missing.

## Implementation Guidance for Next Step (phase-4-e2e)
1. Consolidate operators first (delete per-operator fixtures/tests, add per-width suites).
2. Port randomness suite in one atomic step using existing mock-utils support.
3. Port ConfidentialERC20 smoke suite and add explicit dependency(s) needed by those contracts.
4. Keep strict decrypt-and-assert pattern in every E2E test; no encrypted-handle-only assertions.
