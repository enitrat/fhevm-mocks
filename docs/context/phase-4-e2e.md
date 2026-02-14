# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## PRD Goals for This Pass
Source: `scripts/smithers-hh-v3/prompts/prd.md`

Phase 4 approval blockers are still in sections 4.4, 4.5, and 4.6.

1. Operator breadth is incomplete (need representative coverage across arithmetic, comparison, bitwise, special operators).
2. Randomness E2E coverage is missing (`Rand` flows).
3. ConfidentialERC20 application smoke test is missing.

Quality gate requirements from PRD for all E2E suites:
- Use real encrypt -> compute -> decrypt flow.
- Use `userDecryptEuint()` or `publicDecryptEuint()`.
- Assert decrypted expected values.
- No smoke-style assertions like encrypted handle equals `0` without decrypt.

## Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Inventory (Requested `ls`)
From `packages/hardhat-plugin/src/`:
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

## v2 Entry Point Behavior
Source: `packages/hardhat-plugin/src/index.ts`

The v2 plugin bootstraps via imperative extension calls:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task registration via imports:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`

This is the behavior that must remain functionally equivalent in v3, but expressed declaratively.

## Hardhat v3 Source Location and API References
Requested path was `/Users/msaug/zama/hardhat/v-next/packages/hardhat/`; in this checkout the effective root is:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`

Key v3 files reviewed:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`

Declarative plugin examples reviewed:
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-verify/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-mocha/src/index.ts`

## v2 -> v3 API Mapping (Confirmed in Source)
- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider` / `ProviderWrapper` interception -> `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`)
- v2 side-effect tasks -> `tasks: [ ...build() ]`
- v2 `task()` override style -> v3 `overrideTask("...").setAction(() => import(...)).build()`
- v2 scoped commands -> v3 array IDs with `task(["scope", "subtask"], ...).build()` or `emptyTask([...], ...).build()`
- errors from `hardhat/plugins` -> `HardhatError` / `HardhatPluginError` via `@nomicfoundation/hardhat-errors`

## Mock Utils Inventory (Requested `src/` read)
From `packages/mock-utils/src/`:
- top-level exports and integration surface:
  - `packages/mock-utils/src/index.ts`
- core FHE mock runtime:
  - `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
  - `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
  - `packages/mock-utils/src/fhevm/userDecrypt.ts`
  - `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`

Useful E2E capabilities exposed by mock-utils:
- encrypted input creation: `createEncryptedInput(...).addBool/add8/add16/add32/add64/add128/add256/addAddress().encrypt()`
- decrypt flows: user decrypt and public decrypt helpers through the mock relayer / instance APIs
- mock coprocessor event processing and cleartext lookup for encrypted handles

## E2E-Focused Context for Next Implementation Units
Given current feedback and PRD requirements, the next phase-4 units should target:
1. Add operator suites beyond the current minimal coverage (comparison, bitwise, special, plus additional arithmetic widths).
2. Port randomness suites from v2 `Rand` references with snapshot/revert checks.
3. Add one ConfidentialERC20 E2E smoke scenario with encrypted amount transfer and decrypted balance assertions.

All new tests must follow decrypt-and-assert, not handle-only smoke assertions.
