# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Scope and Goal
This context pass is for PRD phase 4 E2E work: enforce real encrypt -> compute -> decrypt coverage, remove smoke-only assertions, and close the decrypt-path correctness gap in the v3 plugin runtime.

## Prompt Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## PRD Phase-4 E2E Requirements (Directly Relevant)
From `scripts/smithers-hh-v3/prompts/prd.md` (phase 4 section):
- Every E2E test must run full `createEncryptedInput()` -> on-chain FHE op -> `userDecrypt*`/`publicDecrypt*` -> assert clear value.
- Quality gate forbids assertions that only validate encrypted handles or zero defaults.
- Required core flows: APlusB, public decrypt, user decrypt, ACL, not-initialized checks.
- Additional required breadth: operator subset, randomness, and one app-level scenario (ConfidentialERC20).

## v2 Plugin Source Inventory
`ls packages/hardhat-plugin/src/`:
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Expanded v2 files used for mapping:
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

### v2 Entry-Point Wiring
`packages/hardhat-plugin/src/index.ts` is imperative:
- imports `@nomicfoundation/hardhat-ethers`
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task imports (`./tasks/builtin-tasks`, `./tasks/fhevm`)

Migration implication: v3 must expose equivalent behavior through a declarative `HardhatPlugin` object with `hookHandlers` + `tasks`.

## Hardhat v3 Reference Surface (Authoritative)
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat/` does not exist in this checkout.
Actual v3 package path is `/Users/msaug/zama/hardhat/v-next/hardhat/`.

`ls /Users/msaug/zama/hardhat/v-next/hardhat/`:
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `console.sol`
- `coverage.sol`
- `eslint.config.js`
- `package.json`
- `src`
- `templates`
- `test`
- `tsconfig.json`

Key v3 API files read:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/clean/index.ts`

### Concrete v2 -> v3 Mapping
- `extendConfig` -> `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`)
- `extendEnvironment` -> `hookHandlers.hre.created`
- `extendProvider` / `ProviderWrapper.request` interception -> `hookHandlers.network` (`newConnection`, `onRequest`, `closeConnection`)
- v2 side-effect tasks -> v3 `tasks: TaskDefinition[]` via `task()/emptyTask()/overrideTask()` and `.build()`
- plugin errors -> `HardhatPluginError` / `HardhatError` from `@nomicfoundation/hardhat-errors`

## Mock Utils Surface for E2E/Decrypt Paths
`packages/mock-utils/src/` includes all runtime primitives needed to keep behavior aligned:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/relayer-sdk/relayer/userDecrypt.ts`
- `packages/mock-utils/src/relayer-sdk/relayer/publicDecrypt.ts`
- `packages/mock-utils/src/fhevm/FheType.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`

Important observation:
- v2 decrypt helpers (`userDecryptEuint`, `publicDecryptEuint`, etc.) rely on mock-utils decryption logic and ACL/signature checks through `MockFhevmInstance` and relayer payload semantics.

## Current v3 Plugin and E2E Baseline (Phase-4 Status)
Key v3 plugin files:
- `packages/hardhat-plugin-v3/src/index.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/config.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/hre.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin-v3/src/internal/tasks/index.ts`

E2E infrastructure already present:
- `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.ts`
- `packages/hardhat-plugin-v3/test/e2e/mock-fhevm-infrastructure.ts`
- `packages/hardhat-plugin-v3/test/e2e/scenario-helpers.ts`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/hardhat.config.ts`
- core flow tests and one operator test file under `packages/hardhat-plugin-v3/test/e2e/`

### Critical Root Cause Confirmed
The plugin decrypt path is still placeholder/default:
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
  - `userDecrypt()` returns `{}`
  - `publicDecrypt()` returns `[]`
  - `userDecryptEuint()` and `publicDecryptEuint()` return `0n`
  - boolean/address decrypt methods return constant defaults
  - encrypted input builder returns zero-hash handles and zero-hash proof

Network hook behavior reflects these defaults:
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
  - `RELAYER_V1_USER_DECRYPT` reads `fhevmApi.userDecrypt(...)` and serializes missing values as `"0x"`
  - `RELAYER_V1_PUBLIC_DECRYPT` reads `fhevmApi.publicDecrypt(...)` and ABI-encodes current placeholder array
  - `RELAYER_V1_INPUT_PROOF` returns empty `handles/signatures`
  - `FHEVM_GET_CLEAR_TEXT` returns `"0x"` for each requested handle

This matches prior feedback: coprocessor-path assertions can be non-zero while plugin decrypt APIs remain functionally incorrect.

### Tests Currently Demonstrating the Gap
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts` expects non-zero coprocessor value but plugin public decrypt returns defaults
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-user-decrypt.test.ts` expects non-zero coprocessor values while plugin user decrypt returns defaults
- `packages/hardhat-plugin-v3/test/e2e/operators-add-euint8-euint8.test.ts` currently asserts plugin decrypt default (`0n`) next to real coprocessor value

## Focused Implementation Guidance for Next Unit
1. Replace v3 placeholder decrypt implementations in `FhevmEnvironment` with mock-utils-backed logic equivalent to v2 semantics.
2. Ensure `network.ts` relayer handlers emit real decrypted payloads (not empty/default fallback values).
3. Update E2E assertions to require plugin decrypt correctness (remove default-value acceptance).
4. Expand operator coverage (13+ target), then add randomness and ConfidentialERC20 suites per PRD quality gate.

## Constraints to Preserve
- ESM imports with `.js` suffixes
- `import type` for type-only references
- bracket notation for index signatures
- explicit undefined checks on indexed access
- `HardhatError`/`HardhatPluginError` from `@nomicfoundation/hardhat-errors`
- Node native test runner: `node --test ./test/**/*.test.ts`
