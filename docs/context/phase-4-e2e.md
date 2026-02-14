# Phase 4 E2E Context ([pass 1/5])

## Scope
This context captures the references needed to complete **Phase 4: Documentation & E2E Tests** for the Hardhat v3 migration.

Primary goal from `scripts/smithers-hh-v3/prompts/prd.md`:
- Replace placeholder E2E coverage with real **encrypt -> compute -> decrypt** validation.
- Enforce decrypt-and-assert quality gate (no `assert.equal(..., 0n)` anti-pattern).
- Expand operators, add randomness tests, and add one ConfidentialERC20 smoke test.

## Source Docs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Source Inventory
From `packages/hardhat-plugin/src/`:

- Entry and wiring:
  - `packages/hardhat-plugin/src/index.ts`
  - `packages/hardhat-plugin/src/type-extensions.ts`
  - `packages/hardhat-plugin/src/types.ts`
- Extension points:
  - `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
  - `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
  - `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
  - `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- Core runtime:
  - `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
  - `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
  - `packages/hardhat-plugin/src/internal/FhevmEnvironmentPaths.ts`
- Deploy/setup:
  - `packages/hardhat-plugin/src/internal/deploy/setup.ts`
  - `packages/hardhat-plugin/src/internal/deploy/PrecompiledFhevmHostContracts.ts`
  - `packages/hardhat-plugin/src/internal/deploy/ZamaConfigDotSol.ts`
- Tasks:
  - `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
  - `packages/hardhat-plugin/src/tasks/fhevm.ts`

## v2 Entry Point Summary
`packages/hardhat-plugin/src/index.ts` does imperative registration:
- imports `@nomicfoundation/hardhat-ethers`
- calls `extendConfig(configExtender)`
- calls `extendEnvironment(envExtender)`
- calls `extendProvider(providerExtender)`
- imports tasks as side effects (`./tasks/builtin-tasks`, `./tasks/fhevm`)

Migration implication: v3 package must replace this with a declarative `HardhatPlugin` object (`hookHandlers` + `tasks[]`).

## Hardhat v3 Reference Files (authoritative)
Hardhat v3 source is in this workspace at:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`

Key API references used:
- Plugin object and factories:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- Hook categories and config/hre hook signatures:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- Task definition and builder contracts:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- Network hook augmentation (critical for provider interception):
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- Runtime and errors:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hre.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`

### v2 -> v3 API mapping used for implementation
- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `resolveUserConfig`, optional `validateUserConfig`)
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider` / `ProviderWrapper` -> `hookHandlers.network.onRequest` (+ `newConnection` lifecycle)
- side-effect tasks -> declarative `tasks: [task(...).setAction(...).build(), overrideTask(...).setAction(...).build()]`

## Mock Utils Available for E2E
Root exports and packages:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/constants.ts`
- `packages/mock-utils/src/README.md`

Core helpers relevant to real E2E flows:
- Provider/network helpers:
  - `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
  - `packages/mock-utils/src/ethers/provider.ts`
  - `packages/mock-utils/src/ethers/storage.ts`
- Mock coprocessor + DB:
  - `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- Encrypted input + relayer RPC methods:
  - `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
  - `packages/mock-utils/src/fhevm/relayer/methods.ts`
- Decrypt helpers and API types:
  - `packages/mock-utils/src/fhevm/userDecrypt.ts`
  - `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- Contract wrappers/interfaces:
  - `packages/mock-utils/src/fhevm/contracts/index.ts`

Notable RPC constants from `packages/mock-utils/src/fhevm/relayer/methods.ts`:
- `fhevm_relayer_metadata`
- `fhevm_relayer_v1_public_decrypt`
- `fhevm_relayer_v1_user_decrypt`
- `fhevm_relayer_v1_input_proof`
- `fhevm_getClearText`
- `fhevm_createDecryptionSignatures`

## Current Phase 4 E2E Status (evidence snapshot)
Current tests in `packages/hardhat-plugin-v3/test/e2e/` include:
- `aplusb.test.ts`
- `fhe-counter-public-decrypt.test.ts`
- `fhe-counter-user-decrypt.test.ts`
- `test-acl.test.ts`
- `operators-add-euint8-euint8.test.ts`

Current fixture contracts include:
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/APlusB.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/FHECounterPublicDecrypt.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/FHECounterUserDecrypt.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestACL.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestOperatorAdd.sol`

Observed against PRD quality gates:
- `APlusB.sol`, `FHECounterPublicDecrypt.sol`, `FHECounterUserDecrypt.sol`, and `TestACL.sol` do plaintext integer math over `bytes32` values (no `@fhevm/solidity` FHE ops).
- Multiple tests still assert decrypted values as `0n`:
  - `packages/hardhat-plugin-v3/test/e2e/aplusb.test.ts`
  - `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts`
  - `packages/hardhat-plugin-v3/test/e2e/fhe-counter-user-decrypt.test.ts`
  - `packages/hardhat-plugin-v3/test/e2e/test-acl.test.ts`
  - `packages/hardhat-plugin-v3/test/e2e/operators-add-euint8-euint8.test.ts`
- `TestOperatorAdd.sol` is currently the only fixture using real FHE ops via `@fhevm/solidity/lib/FHE.sol`.

## Immediate Implementation Guidance for Phase 4
- Keep `hre-bootstrap`, `scenario-helpers`, and fixture project wiring as baseline infrastructure.
- Rewrite/replace plaintext fixture contracts to call real FHE operations.
- Ensure each E2E test decrypts and asserts expected non-zero/meaningful outputs.
- Expand operator coverage (arithmetic/comparison/bitwise/special; multiple widths).
- Add randomness suite and one ConfidentialERC20 smoke path.
- Preserve v3 style constraints in plugin/test code:
  - ESM imports with `.js`
  - `import type` for type-only imports
  - bracket notation for index signatures
  - explicit `undefined` checks for indexed access
  - `HardhatError`/typed hardhat-errors usage where applicable
