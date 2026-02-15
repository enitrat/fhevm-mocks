# Phase 6 Production Context ([pass 1/5] phase-6-production)

## Objective
Gather implementation context for **Phase 6: Plugin API Fix & Production Readiness** of the Hardhat v2 -> v3 migration, with emphasis on the final unresolved PRD deliverables.

## Primary Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md` (Phase 6 section)
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/constants.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/type-extensions.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/internal/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/internal/initialization.ts`

## Required Directory Listings

### v2 plugin (`ls packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal/`
- `task-names.ts`
- `tasks/`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 reference
Prompt path requested: `/Users/msaug/zama/hardhat/v-next/packages/hardhat`.

Local path present in this workspace: `/Users/msaug/zama/hardhat/v-next/hardhat`.

`ls /Users/msaug/zama/hardhat/v-next/hardhat`:
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `console.sol`
- `coverage.sol`
- `eslint.config.js`
- `package.json`
- `src/`
- `templates/`
- `test/`
- `tsconfig.json`

### mock-utils (`ls packages/mock-utils/src`)
- `constants.ts`
- `ethers/`
- `fhevm/`
- `index.ts`
- `relayer-sdk/`
- `utils/`
- plus package/build metadata files

## v2 Baseline Entry Point
Source: `packages/hardhat-plugin/src/index.ts`

Current v2 plugin behavior is imperative and side-effect driven:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task registration via `./tasks/builtin-tasks` and `./tasks/fhevm`
- side-effect runtime/type augmentation via `./type-extensions`

This is the behavior to preserve in v3 using declarative plugin objects, hooks, and task definitions.

## v2 -> v3 API Mapping (Relevant to Phase 6)

### Plugin registration
- v2: imperative calls in `index.ts`
- v3: `HardhatPlugin` object with `id`, `npmPackage`, `hookHandlers`, `tasks`
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`

### Hook categories and signatures
- `config`, `hre` in core hooks
- `network` is added by network-manager type extension
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`

### Connection-level augmentation pattern
- Hardhat-ethers v4 augments `NetworkConnection` (not `HardhatRuntimeEnvironment`) and injects `connection.ethers` in `network.newConnection`
  - references:
    - `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/type-extensions.ts`
    - `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/internal/hook-handlers/network.ts`

### Request interception
- v3 interception should be in `network.onRequest` (connection-scoped)
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

### Tasks
- v3 task definitions are declarative and must call `.build()`
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`

## mock-utils Capability Summary for Plugin Runtime
From `packages/mock-utils/src/`:
- Mock coprocessor and DB: `MockCoprocessor`, `FhevmDBMap`
- RPC method constants for relayer methods: `fhevm_relayer_*`, `fhevm_getClearText`
- Provider helpers for Hardhat/Anvil detection and minimal provider operations
- Decryption helpers and typed decrypt options (`userDecryptHandleBytes32`, `FhevmUserDecryptOptions`)
- FHEVM constants including chain IDs and host-contract package name

These modules are sufficient for in-plugin mock-network setup and decrypt/query flows without test-only infrastructure glue.

## Phase 6 PRD Targets (Extracted)
- `const { ethers, fhevm } = await network.connect()` works
- `hre.fhevm` deleted; connection-scoped API only
- mock infrastructure auto-deployed on first mock-network connection
- `initializeCLIApi()` deleted entirely
- docs/readme aligned with actual API

## Current Status and Remaining Explicit Deliverables
Given prior feedback, Phase 6 is largely complete but these **5 explicit PRD items remain**:
1. Delete `initializeCLIApi` from runtime interface, implementation, and task call-sites.
2. Evaluate and remove or simplify `withProviderConnection` / `getLatestProvider` fallback paths if now redundant with connection-owned provider.
3. Clean `docs/04-custom-tasks.md` by removing `initializeCLIApi` references.
4. Fix README type name `ZamaConfig` -> `ZamaEthereumConfig`.
5. Remove any README references to `hre.fhevm` and align examples to `connection.fhevm`.

## File-Level Implementation Guide for Remaining Work
- Runtime API and implementation:
  - `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
  - `packages/hardhat-plugin-v3/src/internal/FhevmExternalAPI.ts`
  - `packages/hardhat-plugin-v3/src/types.ts`
- Task call-sites:
  - `packages/hardhat-plugin-v3/src/internal/tasks/actions/*.ts`
- Provider fallback/cache evaluation:
  - `packages/hardhat-plugin-v3/src/internal/provider-context.ts`
  - `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- Documentation cleanup:
  - `packages/hardhat-plugin-v3/docs/04-custom-tasks.md`
  - `packages/hardhat-plugin-v3/README.md`

## Production Constraints to Preserve
- ESM + `.js` import specifiers
- `import type` for type-only imports
- no unchecked indexed access
- no `any` casts
- use Hardhat v3 declarative plugin APIs and typed errors from `@nomicfoundation/hardhat-errors`

## Summary
This pass confirms the exact v2 baseline, authoritative Hardhat v3 API patterns, and mock-utils runtime capabilities, and narrows Phase 6 completion to the five remaining deletion/cleanup tasks above.
