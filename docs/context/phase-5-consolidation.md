# Phase 5 Consolidation Context ([pass 1/5] phase-5-consolidation)

## Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/` (requested listing + recursive inventory)
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (requested path; not present locally)
- `/Users/msaug/zama/hardhat/v-next/hardhat/` (resolved Hardhat v3 source root used)
- `packages/mock-utils/src/` (requested listing + key API files)
- `packages/hardhat-plugin-v3/INTERNAL_AUDIT.md`

## PRD Extraction: Phase 5 Scope and Gates
From `scripts/smithers-hh-v3/prompts/prd.md` section **"Phase 5: Consolidation & Hardening"**:

### 5.1 Test Infrastructure Hardening
- Compile lock: add timeout + stale-lock detection + exit cleanup.
- Add `.compile-e2e-lock` ignore and remove stale lock artifacts.
- Add coprocessor cleanup APIs/hooks for safe test isolation.
- Add explicit test timeouts (E2E and unit suites).
- Add tests for `src/testing.ts` and verify `"./testing"` export map.

### 5.2 Public API Type Safety & Surface
- Remove `unknown` usage from `HardhatFhevmRuntimeEnvironment` public API.
- Convert `userDecrypt` from positional args to a typed options object.
- Export missing public symbols (`HardhatFhevmError`, task name constants).
- Remove internal-only APIs (`handleEvmRevert`) from public interface.

### 5.3 Internal Code Cleanup
- Remove dead constants.
- Replace exception-based control flow with explicit state checks.
- Deduplicate `isRecord` into a single shared implementation.
- Consolidate integer parsing.

### 5.4 Test Performance & Helper Consolidation
- Share HRE/compile setup per operator test suite.
- Collapse helper wrapper proliferation into generic helpers.
- Keep operator test helper exports compact and generic.

### Phase 5 Quality Expectations
- Production readiness, no deadlocks, cleaner API surface.
- Strong typing over runtime checks where practical.
- `npm run typecheck` and `npm run test` clean.
- Zero stale-lock regressions and no uncontrolled global-state leaks.

## Requested Listings

### v2 Plugin Source (`ls -1 packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal`
- `task-names.ts`
- `tasks`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 Source
Requested path:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present)

Resolved local path used:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

### v2 Plugin Recursive Inventory (for migration lookup)
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/error.ts`

## v2 Entry Point Baseline
Source: `packages/hardhat-plugin/src/index.ts`

Imperative v2 side effects:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- task loading via side-effect imports (`./tasks/builtin-tasks`, `./tasks/fhevm`)
- runtime/type augmentation via `./type-extensions`

Migration baseline for v3:
- one declarative `HardhatPlugin` object with lazy `hookHandlers` and declarative `tasks` array.

## Hardhat v3 Declarative Plugin API References

### Core plugin contract
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
  - `HardhatPlugin` shape: `id`, `npmPackage`, `dependencies`, `hookHandlers`, `tasks`, `globalOptions`.
  - `hookHandlers` are lazy factories returning default exports.

### Hook contracts and execution model
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
  - Base categories: `config`, `hre`, etc.
  - Config hooks: `extendUserConfig`, `validateUserConfig`, `resolveUserConfig`.
  - HRE hook: `created`.
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/hook-manager.ts`
  - Chained handler semantics and plugin handler ordering.

### Network hook extension (replacement for v2 provider wrapper)
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
  - Adds `network.newConnection`, `network.closeConnection`, `network.onRequest`.
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
  - Request interception and per-connection handler lifecycle.

### Declarative task builders
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
  - `task`, `overrideTask`, `emptyTask`, `globalOption` builders.
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
  - task definition types and `.build()` contract.

### Plugin composition example
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
  - concrete `HardhatPlugin` example with `hookHandlers` and dependencies.

### Error API for plugins
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
  - re-exports `HardhatPluginError` from `@nomicfoundation/hardhat-errors`.

## v2 -> v3 API Mapping (Phase-5 Relevant)

| v2 pattern | v3 equivalent | Reference |
| --- | --- | --- |
| `extendConfig(...)` | `hookHandlers.config` chain (`extendUserConfig` / `validateUserConfig` / `resolveUserConfig`) | `src/types/hooks.ts` |
| `extendEnvironment(...)` | `hookHandlers.hre.created` | `src/types/hooks.ts` |
| `extendProvider(...)` + `ProviderWrapper` | `hookHandlers.network.onRequest` + connection hooks | `network-manager/type-extensions/hooks.ts` |
| side-effect task registration | declarative `tasks: [task(...).build(), overrideTask(...).build()]` | `src/internal/core/config.ts` |
| `HardhatPluginError` from `hardhat/plugins` | `HardhatPluginError` from `@nomicfoundation/hardhat-errors` | `src/plugins.ts` |

## Phase-5 Workstream File Targets

### 5.1 Test hardening
- `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.ts`
- `packages/hardhat-plugin-v3/src/testing.ts`
- `packages/hardhat-plugin-v3/src/internal/mock-coprocessor-context.ts`
- `packages/hardhat-plugin-v3/test/e2e/mock-fhevm-infrastructure.ts`
- `packages/hardhat-plugin-v3/test/e2e/*.test.ts`
- `packages/hardhat-plugin-v3/test/internal/*.test.ts`
- `packages/hardhat-plugin-v3/package.json`

### 5.2 API safety and exports
- `packages/hardhat-plugin-v3/src/types.ts`
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin-v3/src/index.ts`

### 5.3 Internal cleanup
- `packages/hardhat-plugin-v3/src/internal/constants.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/hre.ts`
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin-v3/src/internal/type-guards.ts` (new)
- `packages/hardhat-plugin-v3/test/internal/constants.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/type-guards.ts`

### 5.4 Operator test performance and helper consolidation
- `packages/hardhat-plugin-v3/test/e2e/operator-scenarios.ts`
- `packages/hardhat-plugin-v3/test/e2e/operator-test-definition.ts`
- `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.ts`
- `packages/hardhat-plugin-v3/test/e2e/operators-*.test.ts`

## Audit Snapshot for Consolidation Priorities
Source: `packages/hardhat-plugin-v3/INTERNAL_AUDIT.md`

Highest-impact issues directly aligned with Phase 5:
- stale compile lock deadlock risk
- `unknown`-typed public API regressions
- missing coprocessor cleanup hooks for parallel tests
- dead constant surface and test-only leftovers
- exception-driven fast-path flow in network hook
- duplicated type guards and integer parsing helpers
- operator helper/function explosion + repeated heavy suite bootstrap

## Mock Utils Available for v3 Plugin/Test Hardening

### Inventory root
- `packages/mock-utils/src/`

### Key exports and files relevant to consolidation
- `packages/mock-utils/src/index.ts`
  - Re-exports `MockCoprocessor`, `MockFhevmInstance`, `FhevmType`, `FhevmDBMap`, provider helpers, decrypt option types.
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
  - instance creation, encrypted input flow, EIP-712 helpers, decrypt request plumbing.
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - event processing loop, DB-backed cleartext queries, input-proof signature generation.
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
  - `FhevmUserDecryptOptions`, `FhevmPublicDecryptOptions`, and `userDecryptHandleBytes32` helper.
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
  - provider type detection and transport-facing abstraction.

## Implementation Guardrails (Phase 5)
- Keep ESM import style with `.js` suffixes in TypeScript source.
- Use `import type` for type-only imports.
- Avoid public-API `unknown`; prefer concrete types and shared interfaces.
- Preserve Hardhat v3 declarative plugin shape and lazy hook/task loading patterns.
- For this repo workflow: run `cd packages/hardhat-plugin-v3 && npm run check` after changes.

