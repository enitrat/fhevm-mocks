# PRD: Hardhat v3 Plugin Migration

## Overview

Migrate `@fhevm/hardhat-plugin` from Hardhat v2 to v3, producing a new
`@fhevm/hardhat-plugin-v3` package at `packages/hardhat-plugin-v3/`.

The v2 plugin remains untouched. The v3 plugin should provide the same
`hre.fhevm` API surface so that user code (tests, scripts) needs minimal changes.

## Phase 1: Research & Migration Spec

### Goals
- Understand the Hardhat v3 plugin API by reading the v3 source
- Map every v2 API used by the fhevm plugin to its v3 equivalent
- Produce a migration spec file at `docs/context/hh-v3-migration-spec.md`

### Key v2 APIs to Map
| v2 API | Location |
|--------|----------|
| `extendConfig()` | `hardhat/config` |
| `extendEnvironment()` | `hardhat/config` |
| `extendProvider()` | `hardhat/config` |
| `ProviderWrapper` | `hardhat/internal/core/providers/wrapper` |
| `lazyObject()` | `hardhat/plugins` |
| `HardhatPluginError` | `hardhat/plugins` |
| `task()` / `scope()` | `hardhat/config` |
| Module augmentation of `hardhat/types/runtime` | type-extensions.ts |

### Deliverables
- Migration spec with file-by-file plan
- Risk assessment per area
- Recommended migration order

## Phase 2: Core Plugin Migration

### Goals
- Scaffold `packages/hardhat-plugin-v3/` from the v2 plugin
- Migrate the Hardhat integration layer to v3 APIs
- Keep internal logic (FhevmEnvironment, MockCoprocessor) largely unchanged

### Migration Areas (in order)

#### 2.1 Package Scaffolding
- Copy `packages/hardhat-plugin/` → `packages/hardhat-plugin-v3/`
- Update `package.json`: name, peerDependencies (`hardhat: "^3.0.0"`), add `@nomicfoundation/hardhat-errors`
- Update `tsconfig.json` for ESM
- Register in root workspace

#### 2.2 Plugin Entry Point (`src/index.ts`)
- Replace imperative `extendConfig/extendEnvironment/extendProvider` with declarative `HardhatPlugin` object
- Export as default
- Add `id`, `npmPackage`, `dependencies`, `hookHandlers`, `tasks`

#### 2.3 Config Hooks (`src/internal/hook-handlers/config.ts`)
- Implement `extendUserConfig`, `validateUserConfig`, `resolveUserConfig`
- Port existing `ConfigExtender` logic

#### 2.4 HRE Hook (`src/internal/hook-handlers/hre.ts`)
- Implement `created` hook
- Replace `lazyObject()` with direct initialization of `hre.fhevm`

#### 2.5 Network Hooks (`src/internal/hook-handlers/network.ts`)
- Implement `newConnection` hook — replace `extendProvider` + `ProviderWrapper`
- Implement `onRequest` hook — replace RPC method interception
- Port all custom RPC handlers (fhevm_relayer_*, fhevm_get_clear_text, etc.)

#### 2.6 Task Migration (`src/tasks/`)
- Convert `TASK_TEST` override to `overrideTask("test").build()`
- Convert `TASK_NODE` override to `overrideTask("node").build()`
- Convert `TASK_COMPILE_*` overrides
- Convert custom `fhevm` scope tasks to array-ID format
- Move task actions to lazy-loaded imports

#### 2.7 Type Extensions (`src/type-extensions.ts`)
- Update `"hardhat/types/runtime"` → `"hardhat/types/hre"`
- Add `NetworkConnection` type extension if needed
- Add config type extensions

#### 2.8 Error Handling
- Update imports from `hardhat/plugins` → `@nomicfoundation/hardhat-errors`
- Verify `HardhatFhevmError` class still works

### Deliverables
- Complete v3 plugin at `packages/hardhat-plugin-v3/src/`
- Builds and typechecks cleanly

## Phase 3: Tests & Validation

### Goals
- Migrate test infrastructure to work with v3 plugin
- Ensure existing test scenarios pass
- Add v3-specific tests (hook lifecycle, connection management)

### Test Areas

#### 3.1 Test Infrastructure
- Update test hardhat config to use v3 plugin
- Ensure `hardhat ^3.0.0` is in devDependencies
- Adapt test helpers if needed

#### 3.2 Existing Test Migration
- Port encryption/decryption tests
- Port task override tests
- Port provider interception tests
- Port deployment tests

#### 3.3 v3-Specific Tests
- Hook handler registration tests
- NetworkConnection lifecycle tests
- Plugin loading/dependency resolution tests

### Deliverables
- All tests pass
- Build + typecheck clean
- Full functional parity with v2 plugin

## Quality Criteria

- [ ] tsc builds without errors
- [ ] tsc --noEmit passes
- [ ] All tests pass
- [ ] No v2 API imports remain in v3 plugin
- [ ] ESM imports with .js extensions throughout
- [ ] `hre.fhevm` API surface matches v2
- [ ] MockCoprocessor and FhevmEnvironment internals minimally changed
- [ ] @fhevm/mock-utils shared between v2 and v3 plugins
