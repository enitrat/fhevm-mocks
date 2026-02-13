# Phase 3 Tests Context: Hardhat v2 -> v3 Plugin Migration

## Scope
This context document supports **PRD Phase 3: Tests & Validation** from `scripts/smithers-hh-v3/prompts/prd.md`.

### Phase 3 goals (from PRD)
- Migrate test infrastructure to work with the v3 plugin.
- Ensure existing test scenarios pass.
- Add v3-specific tests (hook lifecycle, connection management).

### Phase 3 deliverables (from PRD)
- All tests pass.
- Build + typecheck clean.
- Full functional parity with v2 plugin.

## Prompt references used
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## Source inventory

### v2 plugin source (`packages/hardhat-plugin/src/`)
Top-level listing:
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Key v2 files reviewed for Phase 3:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`

#### v2 entry point behavior summary
`packages/hardhat-plugin/src/index.ts`:
- Imports `@nomicfoundation/hardhat-ethers`.
- Registers imperative extension points:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Registers tasks via side effects:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- Loads HRE augmentation via `./type-extensions`.

#### v2 behavior relevant to test migration
- `tasks/builtin-tasks.ts` overrides `test` and `clean`, and hooks compile/node subtasks. This is where deployment/setup behavior for tests currently happens.
- `EnvironmentExtender` uses `lazyObject` and singleton `fhevmContext`, so v2 tests assume lazy initialization semantics.
- `FhevmProviderExtender` intercepts JSON-RPC methods (`eth_estimateGas`, `eth_sendTransaction`, relayer methods, `fhevm_get_clear_text`) and this must be validated in v3 via `network.onRequest`.

### Hardhat v3 reference source
Requested path in prompt, `/Users/msaug/zama/hardhat/v-next/packages/hardhat`, is not present in this checkout.
Equivalent package path used:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Top-level listing:
- `/Users/msaug/zama/hardhat/v-next/hardhat/CHANGELOG.md`
- `/Users/msaug/zama/hardhat/v-next/hardhat/LICENSE`
- `/Users/msaug/zama/hardhat/v-next/hardhat/README.md`
- `/Users/msaug/zama/hardhat/v-next/hardhat/package.json`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`

Key v3 plugin API files reviewed:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/hook-manager.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/plugins/resolve-plugin-list.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/task-manager.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`

#### v3 mechanics that directly affect Phase 3 tests
- Plugin loading/dependency order is resolved by reverse-topological sort in `resolve-plugin-list.ts`, so dependency tests should verify plugin dependencies are loadable and ordered.
- HRE lifecycle is centralized in `internal/core/hre.ts`; plugin `hre.created` handlers are run sequentially after HRE creation.
- Hook invocation order and lazy handler factory loading are implemented in `hook-manager.ts`, so lifecycle tests can assert single initialization and handler chaining behavior.
- Network interception points are `network.newConnection`, `network.onRequest`, and `network.closeConnection` (network manager hook type extensions).
- Task declarations are builder-based (`task`, `emptyTask`, `overrideTask`) and finalized with `.build()` (`internal/core/config.ts`).

### Mock utils source (`packages/mock-utils/src/`)
Top-level listing:
- `packages/mock-utils/src/LICENSE`
- `packages/mock-utils/src/README.md`
- `packages/mock-utils/src/_cjs/`
- `packages/mock-utils/src/_esm/`
- `packages/mock-utils/src/_types/`
- `packages/mock-utils/src/_version.ts`
- `packages/mock-utils/src/constants.ts`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

Key mock-utils files reviewed for plugin parity tests:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/contracts/FhevmContractsRepository.ts`
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`

#### mock-utils behaviors relevant to test coverage
- `index.ts` re-exports relayer method constants and payload types used by the provider/hook interception path.
- `FhevmMockProvider` encapsulates provider-type detection and JSON-RPC helpers needed for mock-network scenarios.
- `MockCoprocessor` + `FhevmDBMap` provide deterministic handle ingestion/query behavior needed for decrypt and proof scenarios.

## Test inventories

### Existing v2 test corpus
`packages/hardhat-plugin/test/` includes large integration coverage under:
- `hardhat-mock-engine/` (operators, governance, finance, decrypt flows, error flows)
- `sepolia/` (network/deployment scripts and scenarios)
- `unit/` (small focused tests)

Representative files for migration targeting:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestErrors.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/utils/EncryptedErrors.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`

### Current v3 test status
Current tests in `packages/hardhat-plugin-v3/test/`:
- `packages/hardhat-plugin-v3/test/internal/hook-handlers/config.test.ts`
- `packages/hardhat-plugin-v3/test/internal/hook-handlers/hre.test.ts`

Current coverage validates:
- Config hook factory wiring and pass-through behavior.
- HRE created hook wiring, context initialization, and error shape assertions.

Current coverage gap for Phase 3:
- No network hook handler tests yet (`newConnection`, `onRequest`, `closeConnection`).
- No task override migration tests yet (`test`, `node`, compile-related behavior).
- No provider interception parity tests yet (relayer methods, gas multiplier, tx error mutation behavior).
- No plugin dependency resolution/load lifecycle tests.

## v2 -> v3 API mapping for Phase 3 tests

| Phase 3 area | v2 behavior/file | v3 target behavior/file | Test focus |
|---|---|---|---|
| Test infra migration | Side-effect plugin loading + v2 extenders in `packages/hardhat-plugin/src/index.ts` | Declarative plugin object in `packages/hardhat-plugin-v3/src/index.ts` | Validate plugin object wiring, hook categories, task declarations, dependency import (`@nomicfoundation/hardhat-ethers`) |
| HRE extension lifecycle | `envExtender` + `lazyObject` in `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts` | `hre.created` handler in `packages/hardhat-plugin-v3/src/internal/hook-handlers/hre.ts` | Validate single init, context storage, `hre["fhevm"]` availability |
| Provider interception | `ProviderExtender` + `FhevmProviderExtender.request` | `network.onRequest` (and related connection hooks) | Validate JSON-RPC method interception parity and pass-through behavior |
| Task overrides | `packages/hardhat-plugin/src/tasks/builtin-tasks.ts` | Declarative `overrideTask(...).build()` definitions in v3 plugin | Validate deploy/setup effects for `test`/`node`/compile flows |
| Custom scoped tasks | `scope("fhevm")` tree in `packages/hardhat-plugin/src/tasks/fhevm.ts` | Array-ID tasks (for example `["fhevm", "user-decrypt"]`) | Validate command registration and action resolution |
| Type extension | `declare module "hardhat/types/runtime"` in `packages/hardhat-plugin/src/type-extensions.ts` | `declare module "hardhat/types/hre"` in v3 | Type-level test compilation for `hre.fhevm` availability |
| Plugin loading/dependency | Implicit v2 side-effect model | v3 plugin graph resolution in `resolve-plugin-list.ts` + hook manager | Validate dependency load success/failure behavior and handler execution order |

## Phase 3 validation commands
Primary package checks:
- `cd packages/hardhat-plugin-v3 && npm run typecheck`
- `cd packages/hardhat-plugin-v3 && node --test ./test/**/*.test.ts`
- `cd packages/hardhat-plugin-v3 && npm run check`

Expected constraints from project guidance:
- ESM imports with `.js` extensions.
- Type-only imports with `import type`.
- No unchecked indexed access/property assumptions in tests or source.

## Focused implementation notes for pass 1/5 phase-3-tests
- Keep migration tests incremental: start with hook/network lifecycle units, then add parity tests for relayer and deployment/task flows.
- Reuse `@fhevm/mock-utils` primitives instead of duplicating mock behavior.
- Treat `network.onRequest` tests as the v3 replacement for most v2 provider wrapper tests.
- Keep Node native test runner style (`node:test`, `assert/strict`) consistent with existing v3 tests.
