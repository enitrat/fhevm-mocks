# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/` (directory inventory)
- `/Users/msaug/zama/hardhat/v-next/hardhat/` (Hardhat v3 source; requested `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` is not present)
- `packages/mock-utils/src/` (directory inventory + key implementation files)

## PRD Focus: Phase 4 E2E
From `scripts/smithers-hh-v3/prompts/prd.md` (Phase 4, sections 4.2-4.8):
- E2E tests must validate full `encrypt -> compute -> decrypt -> assert` behavior.
- Decrypt-and-assert is mandatory in every E2E scenario (`userDecryptEuint` or `publicDecryptEuint`).
- Operator coverage requires representative width coverage (at least 2-3 widths) and operator categories including `min`, `max`, `shl`, `shr`, `neg`, `not`, `select`.
- Operator tests must be consolidated by width (single Solidity suite contract + single test file per width), not per-operator files.
- Quality gate explicitly rejects smoke assertions like `encryptedResult === 0` without decryption.

Current explicit scope gaps to close (from feedback + PRD alignment):
- Add euint32 operator-width coverage.
- Complete missing euint8 operators (7 remaining).
- Keep all operator tests decrypt/assert based.

## Requested Directory Listings

### v2 plugin source (`ls packages/hardhat-plugin/src/`)
- `error.ts`
- `index.ts`
- `internal/`
- `task-names.ts`
- `tasks/`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 source
Requested in prompt:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` (not found)

Resolved local path:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`

## v2 Plugin Entry Point Baseline
Source: `packages/hardhat-plugin/src/index.ts`

v2 wiring is imperative and side-effect driven:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- imports task modules for registration side effects (`./tasks/builtin-tasks`, `./tasks/fhevm`)
- imports `./type-extensions`

This is the migration baseline to replace with one declarative `HardhatPlugin` object in v3.

## Hardhat v3 API Mapping (Validated Against HH v3 Source)

### Plugin object + hook factories
- File: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `HardhatPlugin` defines:
  - `id`, `npmPackage`, `dependencies`, `hookHandlers`, `tasks`
- `hookHandlers` entries are lazy factories returning modules with default exports.

### Core hook categories
- File: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- Base categories include:
  - `config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
  - `hre` (`created`)

### Network hook extensions (provider interception replacement)
- File: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- Adds `network` hook category with:
  - `newConnection`
  - `closeConnection`
  - `onRequest`
- This is the v3 replacement for v2 `extendProvider`/provider wrapper interception.

### Tasks API (`.build()`-based)
- Files:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- Builder primitives:
  - `task(...)`
  - `overrideTask(...)`
  - `emptyTask(...)`
- Task definitions are declarative and finalized with `.build()`.

### Concrete plugin examples
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/clean/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`

### Error model for v3
- `/Users/msaug/zama/hardhat/v-next/hardhat-errors/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-errors/src/descriptors.ts`
- Use `HardhatError` / `HardhatPluginError` from `@nomicfoundation/hardhat-errors` with typed descriptors.

## v2 Files Relevant to Phase-4 E2E Migration
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`

## Mock Utils Surfaces Needed for E2E Decrypt-and-Assert

Directory inventory confirms shared utility layers under:
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/ethers/`

Key files read:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/coprocessor/CoprocessorEventsHandler.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`

Capabilities confirmed for phase-4 testing:
- Encrypted input construction with width-specific helpers:
  - `add8/add16/add32/add64/add128/add256/addBool/...` then `encrypt()`.
- User decrypt pipeline:
  - `userDecryptHandleBytes32(...)` and EIP-712 signature flow via `MockFhevmInstance`.
- Public/user decrypt helpers exported through mock-utils index.
- Mock coprocessor event execution includes operator computations and random event handling (`FheRand`, `FheRandBounded`).
- DB tracks handles and random counters (`FhevmDBMap`).

## Practical Mapping for Upcoming Implementation
- v2 `extendConfig` behavior maps to v3 `hookHandlers.config` handlers.
- v2 `extendEnvironment` maps to v3 `hookHandlers.hre.created` to install `hre.fhevm` API.
- v2 provider wrapper interception maps to v3 `hookHandlers.network.onRequest` and connection lifecycle hooks.
- v2 side-effect task registration maps to v3 declarative `tasks: [task(...).build(), overrideTask(...).build()]`.

## Phase-4 E2E Checklist Anchors
- Ensure every E2E test decrypts and asserts clear values.
- Complete operator coverage for both:
  - missing euint8 operators
  - new euint32 width suite
- Keep operator tests consolidated by width to match PRD guidance.
- Avoid encrypted-handle-only assertions.
