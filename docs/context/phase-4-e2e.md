# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Inputs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/mock-utils/src/` (inventory + key source files)
- Hardhat v3 reference source under `/Users/msaug/zama/hardhat/v-next/hardhat/src/`

## PRD Goals for [pass 1/5] phase-4-e2e
From `scripts/smithers-hh-v3/prompts/prd.md` (Phase 4):
- Build E2E coverage that validates real FHE computation, not smoke checks.
- Mandatory pattern per test:
  1. Use `hre.fhevm.createEncryptedInput()` with real values.
  2. Execute on-chain FHE operation.
  3. Decrypt with `userDecryptEuint()` or `publicDecryptEuint()`.
  4. Assert decrypted clear value equals expected computation.
- Port high-priority v2 scenarios:
  - `AplusB.ts`
  - `FHECounterPublicDecrypt.ts`
  - `FHECounterUserDecrypt.ts`
  - `TestACL.ts`
  - `TestFHENotInitialized.test.ts`
- Delete/replace broken E2E tests that only assert encrypted value `0`.
- Keep dependency surface minimal and intentional.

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
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` is not present.
Equivalent local path used for reference:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`

Top-level `src/` entries:
- `cli.ts`
- `config.ts`
- `hre.ts`
- `index.ts`
- `internal/`
- `lsp-helpers.ts`
- `plugins.ts`
- `types/`
- `utils/`

## v2 Plugin Entry Point Summary
Source: `packages/hardhat-plugin/src/index.ts`

Current v2 plugin bootstraps imperatively:
- imports `@nomicfoundation/hardhat-ethers`
- calls `extendConfig(configExtender)`
- calls `extendEnvironment(envExtender)`
- calls `extendProvider(providerExtender)`
- loads tasks via side-effect imports:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- loads HRE type augmentation via `./type-extensions`

This is the concrete baseline being migrated to v3 declarative plugin shape.

## Hardhat v2 -> v3 API Mapping (validated with local HH v3 source)

| v2 usage in plugin | v3 equivalent |
|---|---|
| `extendConfig` | `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`) |
| `extendEnvironment` | `hookHandlers.hre.created` |
| `extendProvider` + wrapper interception | `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`) |
| side-effect task registration | `tasks: TaskDefinition[]` in `HardhatPlugin` object |
| `task(...).setAction(...)` | `task(...).setAction(() => import("...")).build()` |
| override builtin task | `overrideTask("...").setAction(...).build()` |

Key reference files:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`

## v2 Plugin Files (phase-4 relevant references)
From `packages/hardhat-plugin/src/` inventory:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`

## Mock Utils Inventory and E2E-Relevant APIs

Source inventory: `packages/mock-utils/src/` includes `fhevm/`, `ethers/`, `utils/`, `relayer-sdk/`.

Key files examined:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`

Confirmed E2E-relevant capabilities:
- `MockFhevmInstance.createEncryptedInput(contractAddress, userAddress)`
- `MockRelayerEncryptedInput.add8/add16/add32/add64/add128/add256/addBool/addAddress`
- `MockRelayerEncryptedInput.encrypt()` returning handles + input proof
- user/public decrypt paths wired through mock relayer + ACL checks
- low-level user decrypt helper in `userDecryptHandleBytes32(...)`
- relayer method constants include:
  - `fhevm_relayer_v1_user_decrypt`
  - `fhevm_relayer_v1_public_decrypt`

## v2 E2E Oracle Files Called Out by PRD
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`

## Phase-4 E2E Guardrails for Implementation
- Do not accept encrypted-handle-only assertions (`encryptedResult === 0`) as E2E validation.
- Every E2E test must assert decrypted clear results.
- Prefer consolidated operator suites (one contract/test per width) over file-per-operator sprawl.
- Keep v3 plugin architecture declarative (plugin object + lazy hook/task imports).
