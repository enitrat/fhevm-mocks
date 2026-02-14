# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`

## PRD Goals for [pass 1/5] phase-4-e2e
From `scripts/smithers-hh-v3/prompts/prd.md` sections 4.3 to 4.6:
- Preserve decrypt-and-assert as mandatory test shape:
  - encrypted inputs via `createEncryptedInput(...)`
  - execute on-chain FHE operation
  - decrypt via `userDecryptEuint()` or `publicDecryptEuint()`
  - assert clear value equals expected computation
- Deliver core flow coverage (APlusB, public decrypt, user decrypt, ACL, init guard).
- Expand operator coverage to full required set:
  - Arithmetic: `add`, `sub`, `mul`, `div`, `rem`
  - Comparison: `eq`, `ne`, `ge`, `gt`, `le`, `lt`
  - Bitwise: `and`, `or`, `xor`, `shl`, `shr`
  - Special: `min`, `max`, `neg`, `not`, `select`
- Add multi-width checks (at least 2 to 3 widths per category, not only `euint8`).
- Add randomness coverage (`rand`, bounded rand, snapshot/revert behavior).
- Add one application-level smoke suite (`ConfidentialERC20`).

Phase status note from feedback:
- Core 4.3 foundation is already in place.
- Remaining scope is concentrated in 4.4, 4.5, and 4.6.
- Next operator in plan order is `div`.

## v2 Plugin Inventory (`packages/hardhat-plugin/src/`)
From `ls packages/hardhat-plugin/src` and recursive listing:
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
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

### v2 Entry Point Behavior (`packages/hardhat-plugin/src/index.ts`)
The v2 plugin is imperative and side-effect based:
- imports `@nomicfoundation/hardhat-ethers` at module top
- registers extenders:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- imports task modules for side effects:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- loads HRE augmentations through `./type-extensions`

### v2 Runtime/Task Responsibilities to Preserve
- Builtin overrides (`tasks/builtin-tasks.ts`):
  - `TASK_TEST`: deploy FHEVM stack before tests
  - `TASK_CLEAN`: remove plugin cache directory
  - `TASK_COMPILE_GET_REMAPPINGS`: inject `@fhevm/solidity` remappings
  - `TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS`: append plugin solidity sources
  - `TASK_NODE_GET_PROVIDER` and `TASK_NODE_SERVER_READY`: deploy on node startup
- Provider interception (`FhevmProviderExtender.ts`):
  - custom RPC methods: `fhevm_relayer_metadata`, `fhevm_relayer_v1_user_decrypt`, `fhevm_relayer_v1_public_decrypt`, `fhevm_relayer_v1_input_proof`, `fhevm_getClearText`
  - wraps `eth_estimateGas` and `eth_sendTransaction`

## Hardhat v3 Reference Inventory
Requested path in task prompt:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat/`

Observed local path:
- `/Users/msaug/zama/hardhat/v-next/hardhat/`

Directory listing captured:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/`

Key API files reviewed:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`

## v2 -> v3 Mapping Confirmed from Sources
- Plugin registration:
  - v2: imperative `extend*` and side-effect task files
  - v3: declarative `HardhatPlugin` object (`types/plugins.ts`) with `hookHandlers`, `tasks`, optional `dependencies`
- Config extension:
  - v2: `extendConfig`
  - v3: `hookHandlers.config` with `extendUserConfig`, `validateUserConfig`, `resolveUserConfig`
- HRE extension:
  - v2: `extendEnvironment`
  - v3: `hookHandlers.hre.created(context, hre)`
- Provider interception:
  - v2: `extendProvider` + `ProviderWrapper.request`
  - v3: network hooks from network-manager extension:
    - `network.newConnection`
    - `network.onRequest`
    - `network.closeConnection`
- Tasks:
  - v2: `task(...).setAction(...)`, `subtask(...)`, overrides through builtin task names
  - v3: builders from `internal/core/config.ts`:
    - `task(...).setAction(async () => import("./task-action.js")).build()`
    - `overrideTask(...)`
    - `emptyTask(...)`
- Error type:
  - hardhat package exports `HardhatPluginError` from `@nomicfoundation/hardhat-errors` (`src/plugins.ts`)

## v2 E2E Oracle References for Porting
Core/internal suites:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`

Operator suites:
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations1.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations2.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations3.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations4.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations5.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations6.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations7.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations8.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations9.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations10.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations11.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations12.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations13.ts`

Application smoke target:
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`

## Mock Utils Inventory (`packages/mock-utils/src/`)
Top-level modules:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

E2E-relevant files:
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`

### Mock APIs Available for E2E
- Input creation:
  - `createEncryptedInput(contractAddress, userAddress)`
  - builder methods `.addBool()`, `.add8()`, `.add16()`, `.add32()`, `.add64()`, `.add128()`, `.add256()`, `.addAddress()`
  - `.encrypt()` returns encrypted handles + input proof
- Decrypt support:
  - user decrypt helpers in `fhevm/userDecrypt.ts`
  - public/user decrypt flow inside `MockFhevmInstance`
- RPC method names used by provider interception:
  - `fhevm_relayer_metadata`
  - `fhevm_relayer_v1_public_decrypt`
  - `fhevm_relayer_v1_user_decrypt`
  - `fhevm_relayer_v1_input_proof`
  - `fhevm_getClearText`
- Random-state support hook points:
  - `FheType` includes `rand` and `randBounded`
  - DB random counter in `FhevmDBMap`

## Current v3 E2E Baseline (Observed)
From `packages/hardhat-plugin-v3/test/e2e/` listing:
- Core flows already present (fixed — use real FHE operations + decrypt-and-assert):
  - `aplusb.test.ts`
  - `fhe-counter-public-decrypt.test.ts`
  - `fhe-counter-user-decrypt.test.ts`
  - `test-acl.test.ts`
  - `test-fhe-not-initialized.test.ts`
- Operator tests: **NEED CONSOLIDATION** — currently separate files per operator, must be batched

## CRITICAL — Operator Test Consolidation

The current v3 operator tests use a wasteful 1-file-per-operator pattern (11 contracts + 11 test files).
The v2 reference architecture uses ONE contract per type width and ONE test file per type width.

**REQUIRED: Consolidate operators into batched files:**

1. **One contract per type width** — ALL operators for that width in a single contract:
   - `FHEVMTestSuiteEuint8.sol` — ~20 functions (add, sub, mul, div, rem, and, or, xor, eq, ne, ge, gt, le, lt, min, max, shl, shr, neg, not, select)
   - `FHEVMTestSuiteEuint32.sol` — same operators for euint32
   - Reference: `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite1.sol` (90 functions, 648 lines)

2. **One test file per type width** — ALL test definitions using `defineBinaryEuint8OperatorE2ETest`:
   - `operators-euint8.test.ts` — ~20 declarative test definitions
   - `operators-euint32.test.ts` — same for euint32
   - Keep `operator-scenarios.ts` and `operator-test-definition.ts` helpers

3. **Total: 4 files** instead of 40+

**ACTION REQUIRED:**
1. DELETE all per-operator contracts (`TestOperatorAdd.sol`, `TestOperatorSub.sol`, etc.)
2. DELETE all per-operator test files (`operators-add-euint8-euint8.test.ts`, etc.)
3. CREATE consolidated `FHEVMTestSuiteEuint8.sol` + `operators-euint8.test.ts`
4. Repeat for euint32
5. Do ALL in a SINGLE implement step — contract is pure boilerplate, tests are declarative

## Randomness Tests — Single Atomic Step

Port from v2 `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts` (14 active tests).
V2 contract: `packages/hardhat-plugin/contracts/test/internal/Rand.sol` (~40 lines).

**This is simple and repetitive.** All 14 tests follow the same pattern:
call `generateXX()` → read handle → `publicDecrypt` → assert range + uniqueness.

**Types:** `ebool`, `euint8`, `euint16`, `euint32`, `euint64`, `euint128`, `euint256`
(unbounded for all, bounded for all except ebool).

**Special tests:**
- Reverting sub-call resilience (generate rand in reverted sub-call, then generate bounded rand in outer scope)
- Snapshot/revert: SKIP (v2 skips it too — coprocessor block tracking bug)

**Mock infrastructure:** All in `mock-utils` already — `CoprocessorEventsHandler` processes `FheRand`/`FheRandBounded` events, `getRandomBigInt()` generates values. **Zero new mock work.**

**Files to create:**
1. `test/e2e/fixture-project/contracts/Rand.sol`
2. `test/e2e/rand.test.ts`

## ConfidentialERC20 Smoke Test — Single Atomic Step

Port from v2 `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts` (11 tests, 402 lines).

**Contract hierarchy (copy from v2):**
- `ConfidentialERC20.sol` (238 lines) — base ERC20 with encrypted balances/allowances
- `ConfidentialERC20Mintable.sol` (43 lines) — adds Ownable2Step + mint
- `IConfidentialERC20.sol` (136 lines) — interface
- `FHEErrors.sol` (9 lines) — error definitions
- `TestConfidentialERC20Mintable.sol` (13 lines) — test wrapper

**IMPORTANT:** Requires `@openzeppelin/contracts` as devDependency (Ownable2Step, IERC20Errors).

**FHE operations exercised (beyond operator tests):**
- `select` (conditional transfer), `isSenderAllowed` (ACL), `fromExternal` (encrypted input)
- `add`, `sub`, `le`, `and` in multi-step flows (approve → transferFrom)
- Raw `userDecrypt` with EIP-712 authorization (tests 6-7)
- Revert assertions for unauthorized handle reuse

**Files to create:**
1. `test/e2e/fixture-project/contracts/token/` — 5 Solidity files from v2
2. `test/e2e/confidential-erc20.test.ts`
3. `test/e2e/confidential-erc20.fixture.ts`

## Immediate Guidance for Next Implementation Units

Each of the following is a **single atomic implement step**:

1. **Operator consolidation** — DELETE 22+ per-operator files, CREATE 4 batched files (see above)
2. **Randomness** — CREATE 2 files (1 contract + 1 test), highly repetitive boilerplate
3. **ConfidentialERC20** — COPY 5 contracts + CREATE 2 test files, largest single step but still mechanical

Keep decrypt-and-assert mandatory in every E2E; avoid encrypted-handle-only assertions.
