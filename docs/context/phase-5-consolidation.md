# Phase 5 Consolidation Context ([pass 1/5] phase-5-consolidation)

## Scope
This document captures the context for Phase 5 consolidation work in the Hardhat v2 -> v3 migration of `@fhevm/hardhat-plugin`.

Current status from prior feedback:
- Phase 5.1: completed
- Phase 5.2: completed
- Phase 5.3: completed
- Phase 5.4: pending (single next logical unit)

Remaining Phase 5.4 objectives:
- Cache HRE + compilation at suite/file scope instead of per-test setup.
- Consolidate operator helper exports:
  - `test/e2e/operator-scenarios.ts`: reduce from 15 exports to <= 5.
  - `test/e2e/operator-test-definition.ts`: reduce from 12 exports to <= 4.
- Keep generic internal helpers as the primary public surface.

## Source Material Read
- `scripts/smithers-hh-v3/prompts/prd.md` (Phase 5 section)
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/` (listing + recursive inventory)
- `packages/mock-utils/src/` (listing + index export surface)
- `/Users/msaug/zama/hardhat/v-next/hardhat/` (Hardhat v3 source root)
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts` (declarative plugin example)

## PRD Extract (Phase 5)
From `scripts/smithers-hh-v3/prompts/prd.md`:
- Phase 5 theme: Consolidation and hardening after functional migration.
- Priority for remaining work is 5.4 test performance and helper consolidation.
- Verification gates for this phase:
  - `npm run check` passes
  - measurable test runtime improvements from shared HRE/compile setup
  - reduced helper export surface in operator test infrastructure

## Requested Directory Listings

### v2 plugin source (`ls packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal`
- `task-names.ts`
- `tasks`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 source
Requested path in prompt:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present)

Resolved local path:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Listing (`ls /Users/msaug/zama/hardhat/v-next/hardhat`):
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `console.sol`
- `coverage.sol`
- `eslint.config.js`
- `package.json`
- `src`
- `templates`
- `test`
- `tsconfig.json`

### mock-utils source (`ls packages/mock-utils/src`)
- `LICENSE`
- `README.md`
- `_cjs`
- `_esm`
- `_types`
- `_version.ts`
- `constants.test.ts`
- `constants.ts`
- `ethers`
- `fhevm`
- `index.ts`
- `package.json`
- `relayer-sdk`
- `utils`

## v2 Entry Point Baseline
Source: `packages/hardhat-plugin/src/index.ts`

Imperative v2 wiring:
- imports `@nomicfoundation/hardhat-ethers` side effect
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task registration via `./tasks/builtin-tasks` and `./tasks/fhevm`
- side-effect module augmentation via `./type-extensions`

This is the behavior baseline that must remain functionally equivalent in v3.

## Hardhat v3 Plugin API References
Core files used as migration references:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`

Key API points confirmed from source:
- Plugin shape is declarative `HardhatPlugin` object (`id`, `npmPackage`, optional `dependencies`, `hookHandlers`, `tasks`).
- Hook handlers are lazy factories returning partial category handlers.
- Core hook categories are in `HardhatHooks` (`config`, `hre`, etc.), with `network` added by network-manager type extension.
- Network interception is done through `network.onRequest` hook, not ProviderWrapper subclassing.
- Task definitions are declarative and built with `task(...).build()`, `overrideTask(...).build()`, `emptyTask(...).build()`.
- Plugin/runtime errors use `HardhatError`/`HardhatPluginError` from `@nomicfoundation/hardhat-errors`.

## v2 -> v3 Mapping Snapshot
- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider`/`ProviderWrapper` interception -> `hookHandlers.network.onRequest` and related network hooks
- side-effect task registration -> declarative task array entries
- imperative plugin bootstrap file -> default export `HardhatPlugin` object

## mock-utils References for v3 Plugin/Test Integration
Key files:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/coprocessor/utils.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/contracts/index.ts`

Exported capabilities relevant to plugin parity and tests:
- decrypt option/result types
- mock coprocessor and event parsing
- DB map and handle/type utilities
- mock provider detection/helpers
- host contract repository utilities

## High-Value v2 Files for Behavioral Parity
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/constants.ts`

## Consolidation Summary
Context is consolidated for Phase 5.4 implementation:
- Phase status is clarified (5.1-5.3 complete, 5.4 open).
- v2 baseline integration points are identified.
- Hardhat v3 declarative plugin APIs and hook/task references are pinned to concrete source files.
- mock-utils integration surface is enumerated for parity and typing.
- The remaining implementation unit is clearly bounded to test performance caching and helper export consolidation.
