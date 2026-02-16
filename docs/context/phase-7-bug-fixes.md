# Phase 7 Bug-Fixes Context ([pass 1/5] phase-7-bug-fixes)

## Scope
- Goal: prepare focused implementation context for remaining Phase 7 bug-fixes in `@fhevm/hardhat-plugin-v3`.
- PRD source: `scripts/smithers-hh-v3/prompts/prd.md` (`## PHASE 7: Bug-fixes`).
- Previous feedback status: 43% complete.
  - Done: P1 ACL enforcement and throw-on-error fixes for user/public decrypt metadata paths.
  - Remaining: 3 HIGH issues in `FhevmEnvironment.ts` and 5 MEDIUM passthrough/silent-return issues in `network.ts`.

## PRD Targets For This Pass
From `scripts/smithers-hh-v3/prompts/prd.md`:
- HIGH (`FhevmEnvironment.ts`)
1. `handleEvmRevert` must throw when no active mock coprocessor exists (avoid state desync).
2. `assertCoprocessorInitialized` must throw when config/provider access is unavailable.
3. `getCoprocessorConfig` must throw instead of returning `ZERO_COPROCESSOR_CONFIG` fallback when unavailable.
- MEDIUM (`network.ts`)
1. Relayer metadata request must throw when metadata method is unavailable (no passthrough).
2. Input-proof request must throw on invalid payload or missing coprocessor (no passthrough).
3. `fhevm_get_clear_text` must throw on invalid payload or missing coprocessor (no passthrough).
4. Input-proof ACL validation must throw when ACL metadata/address is unavailable (no silent return).
5. Keep LOW-severity UX-only paths unchanged.

## References Read
- PRD and migration prompts:
  - `scripts/smithers-hh-v3/prompts/prd.md`
  - `scripts/smithers-hh-v3/prompts/codebase-context.md`
  - `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Inventory (`packages/hardhat-plugin/src/`)
Listed from `ls packages/hardhat-plugin/src/` and `fd . packages/hardhat-plugin/src`:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

### v2 Entry Point Summary
From `packages/hardhat-plugin/src/index.ts`:
- Imports `@nomicfoundation/hardhat-ethers`.
- Uses imperative Hardhat v2 extension APIs:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Loads tasks side-effectfully via `./tasks/builtin-tasks` and `./tasks/fhevm`.
- Loads type extensions via `./type-extensions`.

## Hardhat v3 Reference Inventory
Requested path check:
- `ls /Users/msaug/zama/hardhat/v-next/packages/hardhat/` -> path does not exist in this checkout.

Used authoritative v3 sources under:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`

Key API files:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

Example declarative plugins:
- `/Users/msaug/zama/hardhat/v-next/hardhat-viem/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ignition/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-mocha/src/index.ts`

## v2 -> v3 Mapping (Focused)
From `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md` + v3 source:
- Plugin entry:
  - v2: imperative extension calls in `index.ts`
  - v3: declarative `HardhatPlugin` with `id`, `npmPackage`, `hookHandlers`, `tasks`
- Config:
  - v2: `extendConfig`
  - v3: `config` hooks (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- Environment:
  - v2: `extendEnvironment`
  - v3: `hre.created` hook
- Provider/network:
  - v2: `extendProvider` + wrapper classes
  - v3: `network.newConnection` + `network.onRequest`
- Tasks:
  - v2: side-effect task registration
  - v3: task builders with `.build()` and lazy action imports

## Mock Utils Inventory (`packages/mock-utils/src/`)
Listed from `ls packages/mock-utils/src/` and `fd . packages/mock-utils/src`.

Key reusable utilities for Phase 7 work:
- `packages/mock-utils/src/index.ts` (export surface)
- `packages/mock-utils/src/fhevm/CoprocessorConfig.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `packages/mock-utils/src/fhevm/relayer/payloads.ts`
- `packages/mock-utils/src/fhevm/relayer/mock_payloads.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`

## Current v3 Hotspots (What Still Needs Fixing)
Observed in current plugin code:
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
  - `handleEvmRevert` returns when no active mock coprocessor.
  - `assertCoprocessorInitialized` returns when config cannot be loaded.
  - `getCoprocessorConfig` returns `ZERO_COPROCESSOR_CONFIG` fallback.
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
  - Relayer metadata handler still passes through when metadata method missing.
  - Input-proof handler passes through on invalid payload and missing coprocessor.
  - `fhevm_get_clear_text` handler passes through on invalid payload and missing coprocessor.
  - `assertRelayerInputProofAclAddress` silently returns when relayer metadata/ACL address is unavailable.

## Tests To Update/Add (Phase 7)
Primary test targets:
- `packages/hardhat-plugin-v3/test/internal/FhevmEnvironment.test.ts`
- `packages/hardhat-plugin-v3/test/internal/hook-handlers/network.test.ts`

Required assertions:
- HIGH paths throw explicit errors instead of silent return/fallback values.
- MEDIUM request handlers throw `HardhatFhevmError` instead of passthrough.
- ACL metadata/address missing now fails fast in input-proof path.

## Implementation Checklist For Next Unit
- Update `FhevmEnvironment.ts` (3 HIGH fixes).
- Update `network.ts` (5 MEDIUM fixes).
- Add/adjust unit tests for all changed paths.
- Re-run validation after each change:
  - `cd packages/hardhat-plugin-v3 && npm run check`

