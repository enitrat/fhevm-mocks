# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Scope and Goals (from PRD)
Source: `scripts/smithers-hh-v3/prompts/prd.md` (Phase 4, sections 4.2-4.7)

This pass targets E2E completion gaps. Required outcomes:
- Keep decrypt-and-assert as a hard requirement in every E2E:
  - `createEncryptedInput(...)` -> on-chain FHE operation -> `userDecryptEuint()` or `publicDecryptEuint()` -> assert clear result
- Complete operator coverage required by `4.4`:
  - Arithmetic: `add`, `sub`, `mul`, `div`, `rem`
  - Comparison: `eq`, `ne`, `ge`, `gt`, `le`, `lt`
  - Bitwise: `and`, `or`, `xor`, `shl`, `shr`
  - Special: `min`, `max`, `neg`, `not`, `select`
- Add multi-width coverage (2-3 widths per operator category, not just `euint8`)
- Add randomness coverage from `4.5` (`rand`, bounded randomness, snapshot/revert compatibility)
- Add one application-level smoke suite from `4.6` (`ConfidentialERC20`)

Quality gates to enforce:
- No encrypted-handle-only assertions like `assert.equal(BigInt(encryptedResult), 0n)`
- Every E2E validates actual computation results after decryption

## Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Source Inventory
From `ls packages/hardhat-plugin/src` and subfolders:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

## v2 Entry Point Summary
Source: `packages/hardhat-plugin/src/index.ts`

The v2 plugin is imperative and side-effect based:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task registration via `./tasks/builtin-tasks` and `./tasks/fhevm`
- HRE type augmentation via `./type-extensions`

This is the baseline behavior to preserve in v3 with declarative hooks/tasks.

## Hardhat v3 Reference Source Inventory
Requested path in task text:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` (not present locally)

Resolved local v3 source path:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`

Files reviewed for declarative plugin API and hook/task implementation patterns:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

## Confirmed v2 -> v3 API Mapping
From `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md` and HH v3 source:
- `extendConfig(...)` -> plugin `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment(...)` -> plugin `hookHandlers.hre.created(...)`
- `extendProvider(...)`/`ProviderWrapper` -> plugin `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`)
- imperative tasks -> declarative `tasks: TaskDefinition[]` using builders from `hardhat/config` (`task`, `overrideTask`, `emptyTask`) and `.build()`
- plugin entry -> `HardhatPlugin` object with lazy hook handler modules (`() => import("./hook-handlers/*.js")`)
- plugin errors -> `HardhatPluginError`/`HardhatError` from `@nomicfoundation/hardhat-errors` (via v3 APIs)

## Mock Utils Inventory and E2E-Relevant Utilities
From `ls`/`fd` under `packages/mock-utils/src` and focused reads:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`

Key utilities available for v3 E2E implementation:
- Encrypted input builder chain:
  - `createEncryptedInput(contractAddress, userAddress)`
  - `.addBool/.add8/.add16/.add32/.add64/.add128/.add256/.addAddress()`
  - `.encrypt()` -> `{ handles, inputProof }`
- Decryption support:
  - user-decrypt flow in `fhevm/userDecrypt.ts`
  - public decrypt/user decrypt support in `MockFhevmInstance`
- Mock coprocessor + DB for handle/cleartext lifecycle:
  - `MockCoprocessor`, `FhevmDBMap`
- Relayer RPC method constants used by plugin/provider interception:
  - `fhevm_relayer_v1_public_decrypt`, `fhevm_relayer_v1_user_decrypt`, `fhevm_relayer_v1_input_proof`, `fhevm_relayer_metadata`

## Implementation Guidance for Next Units
- Use v2 E2E patterns as behavioral oracle, but implement in v3 harness conventions.
- For each new E2E suite, assert clear decrypted outputs only (no encrypted-handle sentinel assertions).
- Prioritize missing scope called out by feedback:
  - operator breadth (full required set)
  - multi-width coverage
  - randomness suites
  - `ConfidentialERC20` smoke
- Keep tests compatible with Node 24 test runner conventions used in `packages/hardhat-plugin-v3`.
