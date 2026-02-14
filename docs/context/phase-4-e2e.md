# Phase 4 Context: Documentation and E2E Testing ([pass 1/5])

## Scope (from `scripts/smithers-hh-v3/prompts/prd.md`)
Phase 4 closes migration readiness by adding:
- production README for `@fhevm/hardhat-plugin-v3`
- E2E test infrastructure and critical E2E scenario coverage
- dependency hygiene verification after adding E2E support

PRD priority scenarios to port:
- Core flows: `AplusB`, `FHECounterPublicDecrypt`, `FHECounterUserDecrypt`, `TestACL`, `TestFHENotInitialized`
- Operator subset: arithmetic/comparison/bitwise/special operations
- Randomness flow from `Rand`
- One app-level smoke test (`ConfidentialERC20`)

## Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Source Inventory (`packages/hardhat-plugin/src`)
Top-level listing (`ls`):
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Recursive key files (`fd . packages/hardhat-plugin/src`):
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

### v2 Entry Point Summary (`packages/hardhat-plugin/src/index.ts`)
The v2 entrypoint is imperative:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- task registration through side-effect imports (`./tasks/builtin-tasks`, `./tasks/fhevm`)
- HRE type augmentation through `./type-extensions`

This is the baseline behavior to preserve while moving to v3 declarative hooks/tasks.

## Hardhat v3 Reference Inventory
Requested path in the task:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat`

Status in this workspace:
- that path does not exist
- equivalent source root used for v3 API references is `/Users/msaug/zama/hardhat/v-next/hardhat`

Key v3 plugin API files read:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

Reference plugin implementations read:
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-mocha/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-node-test-runner/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-network-helpers/src/index.ts`

### v3 API Facts for Phase 4
- Plugin definition is declarative `HardhatPlugin` with lazy `hookHandlers` and `tasks` arrays.
- Task definitions are built via `task(...)`, `overrideTask(...)`, and `emptyTask(...)` then `.build()`.
- Network interception happens in `network` hooks (`newConnection`, `onRequest`, `closeConnection`), not provider wrappers.
- HRE extension uses `hre.created` hook.
- Plugin errors come from `@nomicfoundation/hardhat-errors` (`HardhatPluginError` re-exported by `hardhat/plugins`).

## v2 E2E Source Inventory (Porting Inputs)
Main suite root:
- `packages/hardhat-plugin/test/hardhat-mock-engine/`

Priority internal suites:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`

Operator suites:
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

Application smoke suite:
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`

Harness helpers:
- `packages/hardhat-plugin/test/hardhat-mock-engine/signers.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/utils.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.fixture.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.fixture.ts`

### What the Priority v2 E2E Tests Validate
- `AplusB.ts`: full encrypt input -> contract compute -> user decrypt result.
- `FHECounterPublicDecrypt.ts`: public decrypt flow, multi-handle decrypt, and negative non-decryptable path.
- `FHECounterUserDecrypt.ts`: user decrypt flow with EIP-712 signature and batch decrypt.
- `TestACL.ts`: signer/input ACL behavior and authorized vs unauthorized decrypt/compute paths.
- `TestFHENotInitialized.test.ts`: `assertCoprocessorInitialized` failure behavior and error messaging.
- `Rand.ts`: random generation/decrypt across multiple encrypted integer widths and bounded random paths.

## Mock Utils Inventory (`packages/mock-utils/src`)
Top-level modules:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

Migration-relevant files read:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/ethers/provider.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/relayer/index.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `packages/mock-utils/src/fhevm/relayer/payloads.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/contracts/FhevmContractsRepository.ts`

Capabilities directly useful for phase-4 E2E:
- canonical relayer RPC method constants and payload types
- mock coprocessor + DB-backed cleartext handle resolution
- mock instance helpers for EIP-712/user decrypt/public decrypt flows
- provider/network detection helpers for hardhat/anvil behavior

## Current v3 Plugin Baseline (for Phase 4 Planning)
From `packages/hardhat-plugin-v3/`:
- plugin entry is declarative (`src/index.ts`) and already wires config/hre/network hooks and task definitions
- unit tests exist under `packages/hardhat-plugin-v3/test/**`
- no dedicated E2E test directory exists yet for migration parity scenarios
- package dependency shape currently aligns with PRD phase-4 expectations:
  - `dependencies`: `@nomicfoundation/hardhat-errors`
  - `peerDependencies`: `@fhevm/mock-utils`, `@nomicfoundation/hardhat-ethers`, `ethers`, `hardhat`

## v2 -> v3 Mapping Focused on E2E Execution

| v2 E2E dependency | v2 surface | v3 equivalent to exercise in E2E |
|---|---|---|
| HRE extension | `extendEnvironment` + `lazyObject` | `hre.created` hook initializes `hre.fhevm` |
| Provider interception | `ProviderWrapper.request` in `FhevmProviderExtender` | `network.onRequest` hook handlers |
| Connection lifecycle | implicit provider wrapper lifetime | explicit `newConnection` / `closeConnection` hooks |
| Task-driven setup | v2 task/subtask side effects | declarative task definitions in plugin `tasks` |
| Plugin registration | side-effect import | plugin object import in v3 config |

## Phase-4 E2E Implementation Guidance
1. Create E2E harness under `packages/hardhat-plugin-v3/test/e2e/` with a dedicated hardhat config fixture loading the v3 plugin.
2. Port priority internal suites first (`AplusB`, public/user decrypt, ACL, not-initialized) before operators and app smoke tests.
3. Reuse v2 fixture patterns (signers, encrypted input creation, decrypt helper shape) but adapt imports to v3 plugin package and Node test runner style.
4. Keep assertions anchored on `hre.fhevm` user/public decrypt semantics rather than internal implementation details.
5. Use `npm run check` in `packages/hardhat-plugin-v3` after each incremental test port.

## Validation Commands for This Phase
- `cd packages/hardhat-plugin-v3 && npm run check`
- `cd packages/hardhat-plugin-v3 && node --test ./test/**/*.test.ts`
