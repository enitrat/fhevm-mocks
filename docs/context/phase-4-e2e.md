# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## PRD Goals (Phase 4)
From `scripts/smithers-hh-v3/prompts/prd.md`:
- Replace smoke-style checks with real encrypt -> compute -> decrypt assertions.
- Ensure every E2E scenario uses `userDecryptEuint()` or `publicDecryptEuint()` (or equivalent decrypt verification path) and asserts expected clear values.
- Cover core flows: APlusB, public decrypt, user decrypt, ACL, FHE-not-initialized.
- Expand breadth: operators, randomness, and ConfidentialERC20 scenario.
- Remove/avoid assertions that only validate `encryptedResult === 0`.

## Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Source Inventory
Listing from `packages/hardhat-plugin/src/`:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

## v2 Entry Point Summary
`packages/hardhat-plugin/src/index.ts` is imperative wiring:
- imports `@nomicfoundation/hardhat-ethers`
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- task registration via side-effect imports (`./tasks/builtin-tasks`, `./tasks/fhevm`)

Migration implication:
- v3 package must express this as declarative `HardhatPlugin` object (`hookHandlers` + `tasks` array).

## Hardhat v3 Reference Surface (Authoritative)
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat` is not present in this checkout.
Hardhat v3 package is at `/Users/msaug/zama/hardhat/v-next/hardhat`.

Key files used for API mapping:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity/index.ts`

### Concrete v2 -> v3 API mapping
- `extendConfig(...)` -> `hookHandlers.config` (`extendUserConfig`, `resolveUserConfig`, optional `validateUserConfig`).
- `extendEnvironment(...)` -> `hookHandlers.hre.created(context, hre)`.
- `extendProvider(...)` / provider wrapper interception -> `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`).
- Side-effect task registration -> `tasks: [task(...).setAction(() => import(...)).build(), overrideTask(...).build()]`.
- Plugin error surface -> `HardhatPluginError` from `@nomicfoundation/hardhat-errors` (re-exported via `hardhat/plugins`).

## Mock Utils Available (for E2E)
`packages/mock-utils/src/index.ts` exports the primitives needed to keep v2/v3 behavior aligned.

Key files read:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/ethers/provider.ts`
- `packages/mock-utils/src/ethers/storage.ts`

Important relayer/custom RPC method constants (`fhevm/relayer/methods.ts`):
- `fhevm_relayer_metadata`
- `fhevm_relayer_v1_public_decrypt`
- `fhevm_relayer_v1_user_decrypt`
- `fhevm_relayer_v1_input_proof`
- `fhevm_getClearText`
- `fhevm_createDecryptionSignatures`

## Current Phase-4 E2E Baseline (Observed in v3 package)
E2E harness + infra files already present:
- `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.ts`
- `packages/hardhat-plugin-v3/test/e2e/scenario-helpers.ts`
- `packages/hardhat-plugin-v3/test/e2e/mock-fhevm-infrastructure.ts`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/hardhat.config.ts`

Core test files present:
- `packages/hardhat-plugin-v3/test/e2e/aplusb.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-user-decrypt.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/test-acl.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/test-fhe-not-initialized.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/operators-add-euint8-euint8.test.ts`

Fixture contracts currently used:
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/APlusB.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/FHECounterPublicDecrypt.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/FHECounterUserDecrypt.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestACL.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestFHENotInitialized.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/TestOperatorAdd.sol`

### Contract reality snapshot
- Uses real FHE ops (`FHE.fromExternal`, `FHE.add`, etc.):
  - `APlusB.sol`
  - `FHECounterPublicDecrypt.sol`
  - `TestOperatorAdd.sol`
- Plaintext/bytes32 stubs (not true encrypted op flow):
  - `FHECounterUserDecrypt.sol`
  - `TestACL.sol`

### Decrypt-path gaps currently visible in tests
Even where coprocessor cleartext checks succeed, plugin decrypt APIs still return default outputs in several tests:
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts:139`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts:140`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-user-decrypt.test.ts:115`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-user-decrypt.test.ts:116`
- `packages/hardhat-plugin-v3/test/e2e/test-acl.test.ts:74`
- `packages/hardhat-plugin-v3/test/e2e/test-acl.test.ts:113`
- `packages/hardhat-plugin-v3/test/e2e/test-acl.test.ts:114`
- `packages/hardhat-plugin-v3/test/e2e/operators-add-euint8-euint8.test.ts:107`

Positive baseline evidence:
- APlusB decrypt/compute expectation is asserted as `203n` via coprocessor cleartext query:
  - `packages/hardhat-plugin-v3/test/e2e/aplusb.test.ts:103`

## Phase-4-e2e Implementation Focus (next units)
1. Rewrite plaintext fixture contracts (`FHECounterUserDecrypt.sol`, `TestACL.sol`) to real FHE contract patterns matching v2 semantics.
2. Fix plugin decrypt paths used by E2E (`userDecryptEuint`, `userDecrypt`, `publicDecryptEuint`, `publicDecrypt`) so tests assert meaningful non-default clear values.
3. Port missing PRD sections:
   - operator breadth beyond single add case,
   - randomness tests,
   - ConfidentialERC20 smoke scenario.
4. Keep existing robust infra (`hre-bootstrap`, `scenario-helpers`, mock infrastructure) as foundation.

## Coding Constraints to Preserve
- ESM imports with explicit `.js` extensions.
- `import type` for type-only imports.
- Bracket notation for index-signature members.
- Explicit `undefined` checks for indexed access.
- Hardhat errors from `@nomicfoundation/hardhat-errors` with typed codes.
- Node native runner command shape: `node --test ./test/**/*.test.ts`.
