# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## PRD Scope for This Pass
Source: `scripts/smithers-hh-v3/prompts/prd.md`

Phase-4 approval blockers and required coverage:
1. `4.4` operator coverage must include:
- arithmetic: `add`, `sub`, `mul`, `div`, `rem`
- comparison: `eq`, `ne`, `ge`, `gt`, `le`, `lt`
- bitwise: `and`, `or`, `xor`, `shl`, `shr`
- special: `min`, `max`, `neg`, `not`, `select`
2. multi-width validation (2-3 widths per operator category, not only `euint8`)
3. `4.5` randomness tests (`rand`/`randBounded`, snapshot/revert compatibility)
4. `4.6` one application-level smoke suite (`ConfidentialERC20`)

Quality gate in Phase 4:
- each E2E must run encrypt -> on-chain compute -> decrypt -> assert clear result
- E2E suites must use `userDecryptEuint()` or `publicDecryptEuint()`
- no encrypted-handle-only smoke assertions

## Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Inventory (from `ls packages/hardhat-plugin/src`)
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Additional migration-relevant v2 files (from `fd`):
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

## v2 Entry Point (`packages/hardhat-plugin/src/index.ts`)
The v2 plugin uses imperative setup:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task/type registration imports

Phase-4 implication: E2E tests in v3 must validate that this behavior is still equivalent through declarative hooks/tasks.

## Hardhat v3 Reference Inventory
Requested path in prompt:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present in local checkout)

Resolved local path:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

API files reviewed for plugin migration and E2E wiring:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

## v2 -> v3 API Mapping (Confirmed in Source)
- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment` + `lazyObject` -> `hookHandlers.hre.created` direct runtime initialization
- `extendProvider` + `ProviderWrapper` -> `hookHandlers.network.newConnection`/`onRequest`/`closeConnection`
- side-effect task registration -> declarative `tasks: TaskDefinition[]` using `.build()`
- `task()/subtask()/scope()` -> `task()/overrideTask()/emptyTask()` with string or string-array IDs
- `HardhatPluginError` import path -> `@nomicfoundation/hardhat-errors` (re-exported in `hardhat/plugins`)

## Mock Utils Inventory (from `packages/mock-utils/src`)
Top-level:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

E2E-critical files reviewed:
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/FheType.ts`

Key capabilities available to v3 E2E tests:
- encrypted input builder: `createEncryptedInput(...).add8/add16/add32/add64/...`
- decryption paths: `publicDecrypt` + `userDecrypt` (and plugin surface wrappers)
- operator/type metadata includes `rand` and `randBounded` support
- mock coprocessor processes events and resolves clear values from handles

## Current v3 E2E Status Snapshot
Observed under `packages/hardhat-plugin-v3/test/e2e`:
- core flow suites present: `aplusb`, counter user/public decrypt, ACL, not-initialized
- operator suites present only for: `add`, `and`, `eq`, `or`, `xor`
- current operator widths are single-width (`euint8` pairings)
- no randomness suite found
- no ConfidentialERC20 suite found

## Implementation Context for Next Units
1. Expand operator coverage to all PRD-required categories and operators.
2. Add multi-width cases per category (minimum 2-3 widths).
3. Port randomness tests from v2 `Rand` behavior into v3 E2E harness.
4. Add a ConfidentialERC20 smoke test with encrypted amount flow + decrypted balance assertions.
5. Keep strict decrypt-and-assert pattern for every E2E assertion.
