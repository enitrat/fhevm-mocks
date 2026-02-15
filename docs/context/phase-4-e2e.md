# Phase 4 E2E Context ([pass 1/5] phase-4-e2e)

## Sources Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/` (requested directory listing)
- `/Users/msaug/zama/hardhat/v-next/hardhat/` (requested Hardhat v3 source; note below on path correction)
- `packages/mock-utils/src/` (inventory + key APIs for E2E decrypt/assert and randomness)
- `packages/hardhat-plugin-v3/test/e2e/` (current status snapshot for phase gap validation)

## PRD Extraction: Phase 4 E2E Goals and Gates
From `scripts/smithers-hh-v3/prompts/prd.md` sections 4.2-4.8:
- E2E must verify real computation: `encrypt -> on-chain FHE op -> decrypt -> assert clear value`.
- Every E2E test must use decrypt APIs (`userDecryptEuint` or `publicDecryptEuint`), not encrypted-handle smoke assertions.
- Core scenarios to cover: APlusB, public decrypt counter, user decrypt counter, ACL, not-initialized revert.
- Operators must include arithmetic/comparison/bitwise/special with width coverage including at least `euint8`, `euint32`, `euint64`.
- Operator suites should be consolidated by width (one contract + one test file per width).
- Randomness suite should include unbounded/bounded coverage with reverting sub-call resilience and skipped snapshot/revert case.
- Quality gate rejects patterns equivalent to `assert.equal(BigInt(encryptedResult), 0n)` without decryption.

## Requested Listings

### v2 plugin source (`ls -1 packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal`
- `task-names.ts`
- `tasks`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 source
Requested path:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present)

Resolved local path used:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Top-level listing (`ls -1 /Users/msaug/zama/hardhat/v-next/hardhat`):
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

## v2 Entry-Point Baseline
Source: `packages/hardhat-plugin/src/index.ts`

Imperative v2 side-effects:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- imports register task overrides/custom tasks by side effect (`./tasks/builtin-tasks`, `./tasks/fhevm`)
- imports `./type-extensions`

Migration target in v3:
- one declarative `HardhatPlugin` object with lazy hook-handler modules and declarative tasks.

## Hardhat v3 Declarative API References

### Plugin object contract
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `HardhatPlugin` fields used by migration: `id`, `npmPackage`, `dependencies`, `hookHandlers`, `tasks`.
- `hookHandlers` values are lazy async factories (`() => import(...).then(m => m.default)` shape).

### Hook categories and lifecycle
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- Core hooks: `config.extendUserConfig`, `config.validateUserConfig`, `config.resolveUserConfig`, `hre.created`.

### Network hook extension (provider interception replacement)
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- Adds `network.newConnection`, `network.closeConnection`, `network.onRequest`.
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- Shows request interception pipeline and per-connection handler lifecycle.

### Task builders and `.build()`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- Exports `task`, `emptyTask`, `overrideTask`.
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- Declarative task definitions finalized with `.build()`.
- Plugin examples with declarative tasks/hook handlers:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/clean/index.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`

### Errors
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts` (uses `HardhatError`)
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts` (re-exports `HardhatPluginError`)
- Use `@nomicfoundation/hardhat-errors` with typed descriptors/codes for plugin errors.

## v2 -> v3 API Mapping (Implementation-Oriented)

| v2 pattern | v3 equivalent | Reference |
| --- | --- | --- |
| `extendConfig(...)` | `hookHandlers.config` (`extendUserConfig`, `resolveUserConfig`, `validateUserConfig`) | `src/types/hooks.ts` |
| `extendEnvironment(...)` | `hookHandlers.hre.created` | `src/types/hooks.ts` |
| `extendProvider(...)` + wrapper class | `hookHandlers.network.onRequest` + connection hooks | `network-manager/type-extensions/hooks.ts` |
| side-effect task registration | `tasks: [task(...).build(), overrideTask(...).build()]` | `src/internal/core/config.ts`, `src/types/tasks.ts` |

## v2 E2E Reference Files (Porting Ground Truth)

Core flow tests (PRD 4.3):
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`

Randomness references:
- `packages/hardhat-plugin/contracts/test/internal/Rand.sol`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.fixture.ts`

Operators references:
- `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite1.sol`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations1.ts`
- full operator suite listing exists under:
  - `packages/hardhat-plugin/contracts/operators/`
  - `packages/hardhat-plugin/test/hardhat-mock-engine/operators/`

Application-level reference:
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`

## Mock Utils APIs Relevant to E2E

Inventory root:
- `packages/mock-utils/src/`

Key files read and why:
- `packages/mock-utils/src/index.ts`
  - exports test-facing primitives (`MockCoprocessor`, `MockFhevmInstance`, `FhevmType`, decrypt helpers).
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
  - provides `createEncryptedInput`, `generateKeypair`, `createEIP712`, `publicDecrypt`, `userDecrypt`.
- `packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts`
  - encrypted input builders: `addBool`, `add8`, `add16`, `add32`, `add64`, `add128`, `add256`, `encrypt`.
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
  - `userDecryptHandleBytes32` helper + EIP-712 validity/signature wiring.
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - event processing loop and DB-backed cleartext resolution.
- `packages/mock-utils/src/fhevm/coprocessor/CoprocessorEventsHandler.ts`
  - operator evaluation and random-event handling (`FheRand`, `FheRandBounded`).
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
  - handle DB + randomness counter (`incRand`, `randomCounter`).
- `packages/mock-utils/src/utils/math.ts`
  - randomness primitive `getRandomBigInt` used by mock event handling.
- `packages/mock-utils/src/relayer-sdk/relayer/publicDecrypt.ts`
  - clear-value deserialization used by decrypt flow.
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
  - provider typing/detection across Hardhat/Anvil/Ethereum modes.

## Current v3 Phase-4 Status Snapshot (closure update on February 15, 2026)

Current E2E files:
- Core flow tests present: `aplusb`, `fhe-counter-public-decrypt`, `fhe-counter-user-decrypt`, `test-acl`, `test-fhe-not-initialized`.
- Randomness suite present: `rand.test.ts`.
- Application suite present: `confidential-erc20.test.ts`, `confidential-erc20.fixture.ts`.
- Operator suites present for `euint8`, `euint32`, and `euint64`:
  - contracts: `TestOperatorsEuint8.sol`, `TestOperatorsEuint32.sol`, `TestOperatorsEuint64.sol`
  - tests: `operators-euint8.test.ts`, `operators-euint32.test.ts`, `operators-euint64.test.ts`

## Final Gap Audit (PRD §4.2-§4.5)

Audit command set:
- `fd -e test.ts . test/e2e | sort`
- `fd TestOperators test/e2e/fixture-project/contracts | sort`
- `rg -o 'operatorMethodName: "[a-z0-9_]+' test/e2e/operators-euint8.test.ts test/e2e/operators-euint32.test.ts test/e2e/operators-euint64.test.ts | sed 's/.*"//' | sort`
- `rg -n "assert\\.equal\\(BigInt\\(encryptedResult\\), 0n\\)|encryptedResult\\s*===\\s*0" test/e2e -g '*.ts'`
- `rg -n "reverting sub-call|snapshot/revert" test/e2e/rand.test.ts`

Audit result:
- PRD §4.3 core flow scenarios: **PASS**
  - Evidence: all 5 required suites exist in `test/e2e/`.
- PRD §4.4 operator categories (arithmetic/comparison/bitwise/special): **PASS**
  - Evidence: `operators-euint8.test.ts`, `operators-euint32.test.ts`, and `operators-euint64.test.ts` each include add/sub/mul/div/rem, eq/ne/ge/gt/le/lt, and/or/xor/shl/shr, min/max/neg/not/select.
- PRD §4.4 width coverage (`euint8`, `euint32`, `euint64`): **PASS**
  - Evidence: one consolidated contract + one consolidated test per width for all required operators.
- PRD §4.5 randomness coverage and revert-resilience path: **PASS**
  - Evidence: decryptable unbounded/bounded random tests plus `reverting sub-call` case in `rand.test.ts`; skipped `snapshot/revert` case remains explicitly documented with rationale.
- Decrypt-and-assert quality gate: **PASS**
  - Evidence: no forbidden encrypted-handle smoke assertion pattern found by repository scan.

## Remaining E2E Scope Blockers

None found for Phase 4 PRD scope. PRD §4.4 width coverage closure is complete.
