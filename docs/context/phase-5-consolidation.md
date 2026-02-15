# Phase 5 Consolidation Context ([pass 1/5] phase-5-consolidation)

## Scope
This context file prepares implementation for **Phase 5: Consolidation & Hardening** in the Hardhat v2 -> v3 migration of `@fhevm/hardhat-plugin`.

Per the latest workflow feedback:
- Phase **5.1** (test infra hardening) is already delivered.
- Phases **5.2, 5.3, 5.4** remain the open scope.

## Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/` (listing + recursive inventory)
- `packages/mock-utils/src/` (listing + key API files)
- `/Users/msaug/zama/hardhat/v-next/hardhat/` (Hardhat v3 source root)
- `packages/hardhat-plugin-v3/INTERNAL_AUDIT.md`

## PRD Extraction: Phase 5 Goals
From `scripts/smithers-hh-v3/prompts/prd.md` (Phase 5 section):

- **5.2 Public API Type Safety & Surface**
  - Remove `unknown` from public `HardhatFhevmRuntimeEnvironment` API.
  - Refactor `userDecrypt(...)` positional args to a typed options object.
  - Export missing public symbols (`HardhatFhevmError`, task constants).
  - Remove `handleEvmRevert` from public API surface.

- **5.3 Internal Code Cleanup**
  - Remove dead constants.
  - Replace exception-driven flow in hot paths.
  - Deduplicate `isRecord` and consolidate integer parsing.

- **5.4 Test Performance & Helper Consolidation**
  - Reuse HRE/compile setup at suite scope.
  - Collapse repetitive operator helper wrappers to generic helpers.

Quality gates emphasized by PRD:
- zero `unknown` in public API
- zero dead constants
- no stale lock/deadlock regressions
- `npm run typecheck` and `npm run test` passing after each step

## Requested Directory Listings

### v2 plugin root (`ls -1 packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal`
- `task-names.ts`
- `tasks`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 root
Requested path in task:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (**not present locally**)

Resolved existing path used for references:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

### mock-utils root (`ls -1 packages/mock-utils/src`)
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

v2 plugin registration is imperative and side-effect based:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- task side-effect imports (`./tasks/builtin-tasks`, `./tasks/fhevm`)
- HRE type augmentation import (`./type-extensions`)

This is the baseline behavior the v3 declarative plugin must preserve.

## v2 Plugin Files Relevant to Phase 5
Primary migration/reference files under `packages/hardhat-plugin/src/`:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/constants.ts`

## Hardhat v3 Declarative API References

Core API contracts:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`

Network hook extension (replacement for v2 provider wrapper interception):
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`

Concrete plugin examples:
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`

### Mapping: v2 pattern -> v3 pattern
| v2 | v3 | Source |
| --- | --- | --- |
| `extendConfig(...)` | `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`) | `src/types/hooks.ts` |
| `extendEnvironment(...)` | `hookHandlers.hre.created` | `src/types/hooks.ts` |
| `extendProvider(...)` + `ProviderWrapper` | `hookHandlers.network.newConnection` + `onRequest` (+ `closeConnection`) | `network-manager/type-extensions/hooks.ts` |
| side-effect task registration | declarative task definitions with `task()/overrideTask()/emptyTask()` + `.build()` | `src/internal/core/config.ts`, `src/types/tasks.ts` |
| `HardhatPluginError` from `hardhat/plugins` (v2 style) | `HardhatPluginError` from `@nomicfoundation/hardhat-errors` | `src/plugins.ts` |

## mock-utils Files Relevant to Phase 5
Key files under `packages/mock-utils/src/` used by plugin/test flows:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/coprocessor/utils.ts`
- `packages/mock-utils/src/fhevm/contracts/index.ts`

Practical availability from `index.ts` exports:
- decrypt option types (`FhevmUserDecryptOptions`, `FhevmPublicDecryptOptions`)
- coprocessor/event types (`MockCoprocessor`, `CoprocessorEvent`)
- DB utilities (`FhevmDBMap`)
- provider helpers (`FhevmMockProvider`, network detection helpers)

## Current v3 Plugin Targets for Remaining Phase 5 Work

### 5.2 Public API type-safety/surface
- `packages/hardhat-plugin-v3/src/types.ts`
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin-v3/src/index.ts`
- `packages/hardhat-plugin-v3/src/task-names.ts`

### 5.3 Internal cleanup
- `packages/hardhat-plugin-v3/src/internal/constants.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/hre.ts`
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin-v3/src/internal/type-guards.ts` (planned shared guard location)

### 5.4 Test performance/helper consolidation
- `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.ts`
- `packages/hardhat-plugin-v3/test/e2e/operator-scenarios.ts`
- `packages/hardhat-plugin-v3/test/e2e/operator-test-definition.ts`
- `packages/hardhat-plugin-v3/test/e2e/operators-*.test.ts`

## Consolidation Summary
- The imperative v2 integration points and the v3 declarative equivalents are mapped to concrete source files.
- Hardhat v3 references for plugin shape, hook categories, network interception, task builders, and plugin errors are collected.
- mock-utils capabilities needed for typing and test infrastructure are enumerated.
- Remaining phase scope is clearly bounded to 5.2/5.3/5.4 target files.
