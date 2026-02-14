# Phase 4 Context: E2E Testing ([pass 1/5] phase-4-e2e)

## Goal of This Context Pass
Produce a focused implementation context for PRD phase 4 E2E completion, with explicit references for:
- required E2E deliverables in PRD §4.4-§4.6
- v2 behavior and test sources to port
- Hardhat v3 declarative plugin/task/hook APIs
- reusable `@fhevm/mock-utils` modules

## Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/` (full file inventory)
- `packages/mock-utils/src/` (full file inventory + core modules)
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/` (Hardhat v3 API references)
- `packages/hardhat-plugin/test/hardhat-mock-engine/` (v2 E2E source suites)
- `packages/hardhat-plugin-v3/test/e2e/` (current v3 E2E state)

## PRD Phase-4 Deliverables (E2E-Relevant)
From `scripts/smithers-hh-v3/prompts/prd.md`:
- §4.4 Operator subset tests (HIGH):
  - Arithmetic: `add`, `sub`, `mul`, `div`, `rem` on representative widths
  - Comparison: `eq`, `ne`, `ge`, `gt`, `le`, `lt`
  - Bitwise: `and`, `or`, `xor`, `shl`, `shr`
  - Special: `min`, `max`, `neg`, `not`, `select`
- §4.5 Randomness tests (MEDIUM):
  - random generation for `ebool`, `euint8`, `euint16`, `euint32`, `euint64`
  - bounded random generation
  - snapshot/revert compatibility
- §4.6 Application smoke (LOW):
  - ConfidentialERC20 mint/transfer/decrypt flow

### Current Scope Completion (from repo state + feedback)
- Core flow E2E exists: APlusB, public decrypt, user decrypt, ACL, not-initialized.
- Operator coverage started but minimal: only `operators-arithmetic-add` + `operators-arithmetic-sub`.
- Randomness tests: not implemented in v3 E2E.
- ConfidentialERC20 smoke: not implemented in v3 E2E.
- Practical completion for phase scope is partial (~20-25%); §4.4-§4.6 not complete.

## Requested Directory Inventories

### v2 plugin source
`ls -1 packages/hardhat-plugin/src`
- `error.ts`
- `index.ts`
- `internal/`
- `task-names.ts`
- `tasks/`
- `type-extensions.ts`
- `types.ts`

Full inventory captured under `packages/hardhat-plugin/src/` (internal extenders, provider wrappers, deploy setup, tasks).

### Hardhat v3 source location
Requested path in prompt: `/Users/msaug/zama/hardhat/v-next/packages/hardhat/`.
Observed on disk: `/Users/msaug/zama/hardhat/v-next/hardhat/`.

`ls -1 /Users/msaug/zama/hardhat/v-next/hardhat/`
- `CHANGELOG.md`, `LICENSE`, `README.md`, `package.json`
- `src/`, `templates/`, `test/`

### mock-utils source
`ls -1 packages/mock-utils/src/`
- `ethers/`, `fhevm/`, `relayer-sdk/`, `utils/`
- `constants.ts`, `index.ts`, `_version.ts`, package metadata files

## v2 Entry Point Behavior (Reference)
File: `packages/hardhat-plugin/src/index.ts`
- imports `@nomicfoundation/hardhat-ethers` as required side effect
- uses v2 imperative APIs:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- registers tasks via side-effect imports:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- loads type augmentations via `./type-extensions`

Key v2 parity files:
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

## Hardhat v3 API References (Authoritative)

### Declarative plugin object
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`

`HardhatPlugin` shape used in v3:
- `id`
- optional `npmPackage`
- optional `dependencies` / `conditionalDependencies`
- `hookHandlers` factories per hook category
- `tasks` array of built task definitions

### Hook categories and lifecycle
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`

Relevant migration hooks:
- `config.extendUserConfig`, `config.validateUserConfig`, `config.resolveUserConfig`
- `hre.created`
- `network.newConnection`, `network.onRequest`, `network.closeConnection`

### Task builders
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`

Builder mapping:
- `task(...).setAction(async () => import("...")).build()`
- `emptyTask(...).build()`
- `overrideTask(...).setAction(async () => import("...")).build()`

### Network/HRE types
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hre.ts`

### Error type
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`

Use `HardhatPluginError` / `HardhatError` from `@nomicfoundation/hardhat-errors`.

## v2 -> v3 Migration Mapping (E2E-Focused)
- `extendConfig` -> `hookHandlers.config`
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider` + `ProviderWrapper` interception -> `hookHandlers.network.onRequest`
- side-effect task registration -> plugin `tasks: []` with `.build()` definitions
- runtime augmentation module target:
  - v2: `hardhat/types/runtime`
  - v3: `hardhat/types/hre` (+ `hardhat/types/network` when needed)

## mock-utils Reuse Surface for E2E

Primary export:
- `packages/mock-utils/src/index.ts`

Key modules for phase 4:
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - event-driven coprocessor simulation and handle DB interaction
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
  - in-memory handle DB + random counter state
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
  - relayer/custom RPC method constants
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`
  - request helpers for input proof + user/public decrypt + metadata
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
  - EIP-712 and decrypt flows used by high-level tests
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
  - provider type detection and hardhat/anvil capability wiring

## v2 E2E Source Files to Port

Core flows (already ported in v3):
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`

Remaining high-value sources:
- Operators:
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
- Randomness:
  - `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
  - `packages/hardhat-plugin/contracts/test/internal/Rand.sol`
- ConfidentialERC20 smoke:
  - `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
  - `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`
  - `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## Current v3 E2E Baseline
Directory: `packages/hardhat-plugin-v3/test/e2e/`

Implemented:
- `aplusb.test.ts`
- `fhe-counter-public-decrypt.test.ts`
- `fhe-counter-user-decrypt.test.ts`
- `test-acl.test.ts`
- `test-fhe-not-initialized.test.ts`
- `operators-arithmetic-add.test.ts`
- `operators-arithmetic-sub.test.ts`

Harness/support:
- `hre-bootstrap.ts`
- `scenario-helpers.ts`
- `encrypted-input-builder.ts`
- fixture project under `fixture-project/`

Missing for PRD completion:
- operator category coverage beyond add/sub
- randomness suite
- ConfidentialERC20 smoke suite

## Focused Implementation Direction for Next Pass
1. Expand operator suite by category in smallest atomic tests (arithmetic -> comparison -> bitwise -> special), reusing existing E2E harness.
2. Port `Rand` scenarios with deterministic assertions for bounds and entropy checks.
3. Add minimal ConfidentialERC20 smoke flow (mint, encrypted transfer, decrypted balances).
4. Keep tests Node native (`node --test`) and typed, aligned with v3 plugin API and strict TS rules.
