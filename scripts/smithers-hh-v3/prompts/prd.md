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

## Phase 4: Documentation & E2E Tests

### Context

Phase 3 delivered unit tests for the plugin's internal infrastructure (hook
handlers, task actions, RPC interception, serialization). However the plugin
is missing two critical pieces:

1. **No README or usage documentation** — users have no way to know how to
   install, configure, or use the plugin.
2. **No E2E integration tests** — the full encrypt → on-chain compute →
   decrypt flow is never exercised against a real Hardhat network. The v2
   plugin has ~30 E2E test suites under `test/hardhat-mock-engine/` that
   validate contract deployment, FHE operations, ACL enforcement, and
   decryption flows. The v3 plugin has none.

### Goals

- Provide a production-quality README adapted for the v3 plugin API
- Port the most critical v2 E2E test scenarios to validate the v3 plugin
  against a real Hardhat v3 network
- Achieve confidence that the plugin actually works end-to-end, not just
  that its internal plumbing is wired correctly

### 4.1 README & Documentation

Write `packages/hardhat-plugin-v3/README.md` covering:

- Package description and badges
- Peer dependencies list (v3 has fewer than v2: `@fhevm/mock-utils`,
  `@nomicfoundation/hardhat-ethers`, `ethers`, `hardhat`)
- Installation instructions (`npm install --save-dev @fhevm/hardhat-plugin-v3`)
- Plugin registration (v3 uses `hardhat.config.ts` with `defineConfig` and
  plugin imports, not `import "@fhevm/hardhat-plugin"`)
- Minimal `hardhat.config.ts` example using `defineConfig()`
- Quick-start tutorial: deploy a contract, encrypt an input, compute on-chain,
  decrypt the result (adapt the v2 APlusB example to v3 syntax)
- Link to external FHEVM documentation

Reference: `packages/hardhat-plugin/README.md` for structure and tone.

### 4.2 E2E Test Infrastructure

Set up the integration test harness:

- Create `test/e2e/` directory (separate from existing unit tests in `test/`)
- Configure a test `hardhat.config.ts` that loads the v3 plugin
- Set up contract compilation (the v2 contracts in
  `packages/hardhat-plugin/contracts/test/` can be referenced or copied)
- Choose test runner: Hardhat v3's `@nomicfoundation/hardhat-mocha` or
  keep using `node --test` with programmatic Hardhat usage — decide based
  on what v3 supports for integration testing

**CRITICAL REQUIREMENT - Real FHE Computation Testing:**

All E2E tests MUST validate actual FHE computation, not just integration plumbing.

**✅ CORRECT test pattern (from v2 `AplusB.ts`):**
```typescript
const clearAPlusB = await hre.fhevm.userDecryptEuint(
  FhevmType.euint8,
  encryptedAPlusB,
  contractAddress,
  alice
);
expect(clearAPlusB).to.eq(80 + 123);  // ✅ Assert actual computation result
```

**❌ WRONG test pattern (smoke test only - UNACCEPTABLE):**
```typescript
const encryptedResult = await contract.resEuint8();
assert.equal(BigInt(encryptedResult), 0n);  // ❌ Always 0 - tests nothing
```

Every E2E test MUST:
1. Use `hre.fhevm.createEncryptedInput()` with real values from `@fhevm/mock-utils`
2. Execute the FHE operation on-chain
3. Decrypt the result using `userDecryptEuint()` or `publicDecryptEuint()`
4. Assert the decrypted result matches the expected computation (e.g., `80 + 123 = 203`)

Tests that only assert `encryptedResult === 0` or skip decryption entirely are
**NOT E2E tests** — they're smoke tests that provide zero functional validation.
The mock engine in `@fhevm/mock-utils` performs actual computation on encrypted
handles, and tests MUST verify this computation works correctly.

### 4.3 Core FHE Flow Tests (Priority: HIGH)

Port or adapt from v2 `test/hardhat-mock-engine/internal/`:

| V2 Source | What It Validates | Required Assertions |
|-----------|-------------------|---------------------|
| `AplusB.ts` | Encrypted input creation → on-chain FHE add → user decrypt | `expect(clearAPlusB).to.eq(80 + 123)` - MUST decrypt and verify computation |
| `FHECounterPublicDecrypt.ts` | Public decryption flow, multiple decrypt calls, negative tests | `expect(clearCount).to.eq(1)` - MUST verify counter increments correctly |
| `FHECounterUserDecrypt.ts` | User decrypt with EIP-712 signatures, batch decrypt | `expect(clearCountAfterInc1).to.eq(1)`, `expect(clearCountAfterInc2).to.eq(2)` - MUST verify sequential increments |
| `TestACL.ts` | ACL enforcement: unauthorized decrypt rejected, input sender validation | MUST verify authorized decrypts succeed AND unauthorized decrypts revert with expected error |
| `TestFHENotInitialized.test.ts` | `assertCoprocessorInitialized` revert on uninitialized contract | MUST verify the revert occurs with correct error message |

These 5 scenarios cover the critical paths: input → compute → decrypt,
both public and user decrypt, access control, and initialization checks.

**MANDATORY:** Each test MUST use `userDecryptEuint()` or `publicDecryptEuint()`
from `@fhevm/mock-utils` and assert the actual decrypted result. Tests that skip
decryption or only check encrypted handles are INCOMPLETE and will be rejected.

### 4.4 FHE Operator Tests (Priority: HIGH)

Port a representative subset of v2 `test/hardhat-mock-engine/operators/`:

- Arithmetic: `add`, `sub`, `mul`, `div`, `rem` across at least euint8,
  euint32, euint64
- Comparison: `eq`, `ne`, `ge`, `gt`, `le`, `lt`
- Bitwise: `and`, `or`, `xor`, `shl`, `shr`
- Special: `min`, `max`, `neg`, `not`, `select`

The v2 suite has 13 operator files testing all type widths exhaustively.
A v3 port should cover at least 2-3 type widths per operator category to
validate the mock engine works through the v3 network hook layer.

**CRITICAL - CONSOLIDATE OPERATORS, DO NOT CREATE SEPARATE FILES PER OPERATOR:**

The v2 pattern is the reference architecture. V2 puts ALL euint8 operators in
ONE contract (`FHEVMTestSuite1.sol`, 90 functions, 648 lines) and tests them all
from ONE test file (`fhevmOperations1.ts`). The v3 tests MUST follow this pattern.

**DO NOT** create separate contracts/tests per operator (e.g., TestOperatorAdd.sol,
TestOperatorSub.sol, ...). This creates massive file bloat — 22+ files for what
should be 2-4 files. The current v3 tests have 11 separate contracts and 11
separate test files. This is wrong.

**REQUIRED structure — consolidate into these files:**

1. **One contract per type width** containing ALL operators for that width:

   `test/e2e/fixture-project/contracts/FHEVMTestSuiteEuint8.sol`:
   ```solidity
   import { FHE, euint8, ebool, externalEuint8 } from "@fhevm/solidity/lib/FHE.sol";
   import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

   contract FHEVMTestSuiteEuint8 is ZamaEthereumConfig {
       euint8 public resEuint8;
       ebool public resEbool;

       // Arithmetic
       function add_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
           euint8 aProc = FHE.fromExternal(a, inputProof);
           euint8 bProc = FHE.fromExternal(b, inputProof);
           euint8 result = FHE.add(aProc, bProc);
           FHE.allowThis(result); FHE.allow(result, msg.sender);
           resEuint8 = result;
       }
       function sub_euint8_euint8(...) external { /* same pattern */ }
       function mul_euint8_euint8(...) external { /* same pattern */ }
       // ... ALL operators: add, sub, mul, div, rem, and, or, xor, eq, ne, ge, gt, le, lt, min, max, shl, shr, neg, not, select
   }
   ```

   Reference: `packages/hardhat-plugin/contracts/operators/FHEVMTestSuite1.sol`

2. **One test file per type width** using the existing helper pattern:

   `test/e2e/operators-euint8.test.ts`:
   ```typescript
   import { runBinaryEuint8OperatorScenario } from "./operator-scenarios.ts";
   import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

   // Arithmetic
   defineBinaryEuint8OperatorE2ETest({ contractName: "FHEVMTestSuiteEuint8", operatorMethodName: "add_euint8_euint8", leftOperand: 80n, rightOperand: 133n, expectedResult: 213n, runScenario: runBinaryEuint8OperatorScenario });
   defineBinaryEuint8OperatorE2ETest({ contractName: "FHEVMTestSuiteEuint8", operatorMethodName: "sub_euint8_euint8", leftOperand: 34n, rightOperand: 30n, expectedResult: 4n, runScenario: runBinaryEuint8OperatorScenario });
   defineBinaryEuint8OperatorE2ETest({ contractName: "FHEVMTestSuiteEuint8", operatorMethodName: "mul_euint8_euint8", leftOperand: 13n, rightOperand: 7n, expectedResult: 91n, runScenario: runBinaryEuint8OperatorScenario });
   // ... ALL operators in one file
   ```

3. **Total target files for operator coverage:**
   - `FHEVMTestSuiteEuint8.sol` — all euint8 operators (~20 functions)
   - `FHEVMTestSuiteEuint32.sol` — same operators for euint32 width
   - `operators-euint8.test.ts` — all euint8 test cases (~20 definitions)
   - `operators-euint32.test.ts` — all euint32 test cases

   That's **4 files** for complete operator coverage instead of 40+.

**ACTION REQUIRED — consolidation steps:**
1. DELETE all existing per-operator contracts (`TestOperatorAdd.sol`, `TestOperatorSub.sol`, etc.)
2. DELETE all existing per-operator test files (`operators-add-euint8-euint8.test.ts`, etc.)
3. CREATE `FHEVMTestSuiteEuint8.sol` with ALL euint8 operators in one contract
4. CREATE `operators-euint8.test.ts` with ALL test cases using `defineBinaryEuint8OperatorE2ETest`
5. Keep the existing `operator-scenarios.ts` and `operator-test-definition.ts` helpers
6. Repeat for euint32 width
7. Do ALL of this in a SINGLE implement step — the contract is pure boilerplate
   (copy-paste the same 6-line function pattern per operator) and the test file
   is just a list of declarative test definitions

Every operator test MUST:
- Use contracts that call actual FHE operations (not plaintext arithmetic)
- Create encrypted inputs with real test values
- Decrypt the result handle
- Assert the decrypted value matches expected computation

### 4.5 Randomness Tests (Priority: MEDIUM)

Port from v2 `test/hardhat-mock-engine/internal/Rand.ts` — **do ALL in a SINGLE implement step**.

**V2 reference:** `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts` (347 lines, 14 active tests)
**V2 contract:** `packages/hardhat-plugin/contracts/test/internal/Rand.sol` (~40 lines)

**This is a simple, highly repetitive suite.** There is 1 contract and 1 test file.
All 14 tests follow the exact same pattern: call `generateXX()`, read handle, decrypt, assert range + uniqueness.

**Types to cover (all 7 in v2):**

| Type | Unbounded | Bounded | Bound value |
|------|-----------|---------|-------------|
| `ebool` | Yes | No | N/A |
| `euint8` | Yes | Yes | 128 |
| `euint16` | Yes | Yes | 8192 |
| `euint32` | Yes | Yes | 262144 |
| `euint64` | Yes | Yes | 262144 |
| `euint128` | Yes | Yes | 2^100 |
| `euint256` | Yes | Yes | 2^200 |

**Test pattern (identical for every type):**
1. Loop 5-15 times
2. Call `randContract.generateXX()` and wait for tx
3. Read handle from contract state (e.g., `randContract.value8()`)
4. Decrypt via `instance.publicDecrypt([handle])`
5. Assert value is within type range (and < bound for bounded)
6. Collect all values and assert uniqueness (`Set.size >= 2`)
7. For wider types: assert at least one value exceeds the narrower type's range

**Special tests to include:**
- **Reverting sub-call resilience** (test 14 in v2): `generate64Reverting()` calls a sub-function that generates rand then reverts, then generates bounded rand in the outer scope. Verifies reverted randomness doesn't corrupt subsequent generation.
- **Snapshot/revert** (test 15 in v2): SKIP this test (`it.skip`). V2 skips it too — the coprocessor's block tracking gets confused when blocks are reverted (`Error: Invalid block filter fromBlock=97 toBlock=92`).

**Mock infrastructure:** All randomness mock code lives in `packages/mock-utils` (shared between v2/v3):
- `CoprocessorEventsHandler` processes `FheRand` and `FheRandBounded` events
- `getRandomBigInt()` in `mock-utils/src/utils/math.ts`
- `FhevmDBMap.incRand()` tracks random counter
- **Zero new mock work required** — just port the contract + test file

**Files to create:**
1. `test/e2e/fixture-project/contracts/Rand.sol` — port from v2's `contracts/test/internal/Rand.sol`
2. `test/e2e/rand.test.ts` — port from v2's `Rand.ts`, adapt to v3 test harness (node:test + assert)

### 4.6 Application-Level Smoke Test (Priority: LOW)

Port one application-level test to prove complex contracts work — **do ALL in a SINGLE implement step**.

**V2 reference:** `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts` (402 lines, 11 tests)
**V2 fixture:** `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts` (39 lines)

**Contract hierarchy (all existing in v2, copy to fixture-project):**
- `contracts/token/ERC20/ConfidentialERC20.sol` (238 lines) — base ERC20 with encrypted balances/allowances
- `contracts/token/ERC20/extensions/ConfidentialERC20Mintable.sol` (43 lines) — adds Ownable2Step + mint
- `contracts/token/ERC20/IConfidentialERC20.sol` (136 lines) — interface
- `contracts/utils/FHEErrors.sol` (9 lines) — `FHESenderNotAllowed` error
- `contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol` (13 lines) — test wrapper

**IMPORTANT dependency:** These contracts import `@openzeppelin/contracts` (Ownable2Step, IERC20Errors).
Add `@openzeppelin/contracts` as a devDependency in the fixture project or v3 plugin package.json.

**Test cases to port (11 total):**

| # | Test | FHE operations exercised |
|---|------|--------------------------|
| 1 | Post-deployment state | None (pure reads) |
| 2 | Mint tokens | `add` (balance + mint amount), `publicDecrypt` |
| 3 | Transfer between users | `fromExternal`, `le`, `select`, `add`, `sub`, `userDecryptEuint` |
| 4 | Transfer fails on insufficient balance | Same as 3 but transfer amount > balance, balances unchanged |
| 5 | TransferFrom with allowance | Full `approve` → `transferFrom` flow with `fromExternal`, `add`, `sub`, `and` |
| 6 | Non-owner can't read allowance | Raw `userDecrypt` with EIP-712 — expects rejection |
| 7 | Non-owner can't read balance | Raw `userDecrypt` with EIP-712 — expects rejection |
| 8 | Receiver cannot be null address | Reverts with `ERC20InvalidReceiver` |
| 9 | Unauthorized handle reuse (transfer) | Reverts with `FHESenderNotAllowed` |
| 10 | Unauthorized handle reuse (transferFrom) | Reverts with `FHESenderNotAllowed` |
| 11 | Only owner can mint | Access control check |

**Decrypt APIs exercised:**
- `hre.fhevm.userDecryptEuint(FhevmType.euint64, handle, contractAddr, signer)` — tests 2-5
- `hre.fhevm.userDecrypt(handles, privateKey, publicKey, signature, ...)` — tests 6-7 (low-level w/ EIP-712)
- `hre.fhevm.generateKeypair()` + `hre.fhevm.createEIP712(...)` — tests 6-7

**This exercises operations beyond what operator tests cover:** `select`, `isSenderAllowed`, complex multi-step flows (approve → transferFrom), and the raw decrypt API with EIP-712 authorization.

**Files to create:**
1. `test/e2e/fixture-project/contracts/token/` — copy the 5 Solidity files from v2
2. `test/e2e/confidential-erc20.test.ts` — port from v2's `ConfidentialERC20.test.ts`
3. `test/e2e/confidential-erc20.fixture.ts` — port from v2's fixture (39 lines)

### 4.7 Fix Existing Broken Tests (Priority: CRITICAL)

**IMMEDIATE ACTION REQUIRED:**

The currently implemented E2E tests in `packages/hardhat-plugin-v3/test/e2e/`
are fundamentally broken and provide zero functional validation. They MUST be
deleted and rewritten before any new tests are added.

**Files to DELETE:**
- `test/e2e/operators-arithmetic-*.test.ts` (add, sub, mul, div, rem)
- `test/e2e/operators-comparison-*.test.ts` (eq, ne, ge)
- `test/e2e/operators-arithmetic-helpers.ts`
- `test/e2e/operators-comparison-helpers.ts`
- `test/e2e/fixture-project/contracts/TestOperatorArithmetic.sol`
- Any other `TestOperator*.sol` fixture contracts

**Why these tests are worthless:**
1. Fixture contracts perform plaintext arithmetic on zero bytes, not FHE operations
2. Tests assert `encryptedResult === 0` which always passes
3. No decryption is performed, so FHE computation is never validated
4. Mock handles are `0x0`, so `80 + 123` becomes `0 + 0 = 0`
5. These tests would pass even if all FHE functionality was completely broken

**Replacement strategy:**

After deletion, rewrite tests following v2's proven patterns:
1. Use v2's test contracts from `packages/hardhat-plugin/contracts/test/` as reference
2. Each test MUST call `userDecryptEuint()` or `publicDecryptEuint()`
3. Each test MUST assert the decrypted result matches expected computation
4. Use `@fhevm/mock-utils` for real encrypted handle generation

**Quality gate:**

Before Phase 4 can be approved, verify:
- [ ] All `assert.equal(BigInt(encryptedResult), 0n)` assertions are GONE
- [ ] Every E2E test calls `userDecryptEuint()` or `publicDecryptEuint()`
- [ ] Every E2E test asserts a non-zero expected result (e.g., `203`, `1`, `2`)
- [ ] Fixture contracts use actual FHE operations (not plaintext arithmetic)
- [ ] Test inputs use real values (80, 123) that produce meaningful outputs

### 4.8 Dependency Cleanup Verification

Verify `package.json` only contains strictly necessary dependencies:

- **dependencies**: only `@nomicfoundation/hardhat-errors`
- **devDependencies**: only `@nomicfoundation/hardhat-ethers`, `ethers`,
  `hardhat` + any new test deps (e.g. `@nomicfoundation/hardhat-mocha` if
  chosen for E2E, Solidity contract compilation deps)
- **peerDependencies**: only `@fhevm/mock-utils`,
  `@nomicfoundation/hardhat-ethers`, `ethers`, `hardhat`

Note: Phase 4 E2E tests may require adding back some devDependencies
(e.g. `@openzeppelin/contracts` if test contracts use OpenZeppelin,
`@fhevm/solidity` for FHE Solidity imports). These should be added
intentionally with justification, not carried over from v2 wholesale.

### Deliverables

- [ ] **CRITICAL:** All existing broken operator tests DELETED
- [ ] **CRITICAL:** All new E2E tests use decrypt-and-assert pattern (no `assert.equal(result, 0n)`)
- [ ] `packages/hardhat-plugin-v3/README.md` with install, config, and tutorial
- [ ] E2E test infrastructure under `test/e2e/`
- [ ] Core FHE flow tests passing with real decrypt assertions (APlusB, public/user decrypt, ACL, init check)
- [ ] FHE operator subset tests passing with real decrypt assertions
- [ ] Randomness tests passing with real decrypt assertions
- [ ] At least one application-level smoke test passing
- [ ] `npm run typecheck` and `npm run test` still pass (unit + E2E)
- [ ] `package.json` dependencies are minimal and intentional
- [ ] **Quality gate:** Zero E2E tests assert encrypted result = 0 without decryption

## Phase 5: Consolidation & Hardening

### Context

Phases 2–4 delivered a functional v3 plugin with full E2E coverage. An internal
audit (`packages/hardhat-plugin-v3/INTERNAL_AUDIT.md`) identified 25+ issues
across 4 priority tiers. Phase 5 addresses them in atomic, independently
testable steps — grouped so each task is neither trivially small (a one-line
rename) nor overwhelmingly large (a full rewrite of FhevmEnvironment).

**Reference:** `packages/hardhat-plugin-v3/INTERNAL_AUDIT.md` for full details,
file paths, and line numbers.

### Goals

- Fix all Priority 1 (Critical) and Priority 2 (High) audit findings
- Address the most impactful Priority 3 (Medium) findings
- Ensure the plugin is production-ready: no deadlocks, strong types, clean exports
- **CRITICAL AND VERY IMPORTANT**: Completely clean code smells and anti-patterns: remove as many runtime checks as possible in favor of strong typing; ensure consistent data flows; no casts, understandable way of how the plugin works; clean and simple APIs for end consumers. This is very important. We must leave the code in a better state than we found it.

Important Reminders: Good code is:
- Simple
- idiomatic and tasteful; doesn't take shortcuts: do things right
- is written from first principles; doesn't have defensive "just in case" code.
- has idiomatic, safe APIs (including internal APIs) that are self-documenting.

### 5.1 Test Infrastructure Hardening (Audit 1.1 + 1.3 + 2.7 + 3.11)

Make the test suite reliable: no deadlocks, no global state leaks, no silent hangs.

**Files:** `test/e2e/hre-bootstrap.ts`, `src/testing.ts`, `src/internal/mock-coprocessor-context.ts`, `test/e2e/mock-fhevm-infrastructure.ts`, `test/e2e/*.test.ts`, `test/internal/*.test.ts`, `package.json`

**A. Compile lock deadlock (Audit 1.1):**
- Add a **30-second timeout** and **stale lock detection** (if lockdir mtime > 60s, remove and retry) to `acquireCompileLock` in `hre-bootstrap.ts`
- Add cleanup that removes the lock directory on test exit
- Add `.compile-e2e-lock` to the fixture project's `.gitignore`
- Delete the existing stale `.compile-e2e-lock` directory from disk if present

**B. Coprocessor cleanup for parallel safety (Audit 1.3):**
- Add `clearActiveMockCoprocessor()` to `src/testing.ts` (export it)
- Add `afterEach`/`after` hooks in E2E test infrastructure that call `clearActiveMockCoprocessor()`
- Add `--test-concurrency=1` to the test script in `package.json` as a safety net

**C. Test timeouts (Audit 2.7):**
- Add `{ timeout: 60_000 }` to all E2E `describe()`/`it()` calls
- Add `{ timeout: 10_000 }` to all unit test `it()` calls

**D. `testing.ts` test coverage (Audit 3.11):**
- Write unit tests for `setActiveMockCoprocessor`, `getActiveMockCoprocessor`, and `clearActiveMockCoprocessor`
- Verify the `"./testing"` export map entry works

**Verification:** `npm run check` passes. Run tests twice in sequence — no hangs. Simulate a stale lock and confirm recovery.

### 5.2 Public API Type Safety & Surface (Audit 1.2 + 2.1 + 2.2 + 2.6)

Eliminate all `unknown` types from the public interface, fix exports, clean the API surface.

**Files:** `src/types.ts`, `src/internal/FhevmEnvironment.ts`, `src/index.ts`

**A. Restore concrete types (Audit 1.2):**

Replace all 17 `unknown` types in `HardhatFhevmRuntimeEnvironment` with concrete counterparts from v2's `types.ts`:

| Parameter pattern | Replace with | Count |
|-------------------|-------------|-------|
| `user: unknown` | `ethers.Signer` (import type from ethers) | 3 |
| `options?: unknown` | `FhevmUserDecryptOptions` / `FhevmPublicDecryptOptions` (define interfaces) | 6 |
| `handles: readonly unknown[]` | `readonly { handle: string; contractAddress: string }[]` | 1 |
| `parseCoprocessorEvents` param + return | `(ethers.EventLog \| ethers.Log)[]` / `CoprocessorEvent[]` | 2 |
| `transactionReceipt: unknown` | `ethers.TransactionReceipt` | 1 |
| `encryptedInput?: unknown` | `RelayerEncryptedInput` | 1 |
| `tryParseFhevmError` return | Concrete error type | 1 |
| `interface: unknown` in `revertedWithCustomErrorArgs` | `ethers.Interface` | 1 |
| `createEIP712` return | Concrete EIP-712 type | 1 |

Define any needed option/result interfaces in `src/types.ts`.

**B. Refactor `userDecrypt` to options object (Audit 2.6):**

Replace the 8 positional parameters with a single typed options object:
```typescript
interface UserDecryptOptions {
  handles: readonly { handle: string; contractAddress: string }[];
  privateKey: string;
  publicKey: string;
  signature: string;
  contractAddresses: readonly string[];
  userAddress: string;
  startTimestamp: string | number;
  durationDays: string | number;
}
userDecrypt(options: UserDecryptOptions): Promise<Record<string, FhevmScalar>>;
```
Update all call sites (E2E tests, FhevmEnvironment implementation).

**C. Export missing public APIs (Audit 2.1):**
- Add `export { HardhatFhevmError } from "./error.js"` to `src/index.ts`
- Add task name constant exports (`SCOPE_FHEVM_TASK_*`) to `src/index.ts`

**D. Remove `handleEvmRevert` from public interface (Audit 2.2):**
- Remove from `HardhatFhevmRuntimeEnvironment` in `types.ts`
- Access through an internal `FhevmEnvironmentLike` interface used only by `network.ts`

**Verification:** `npm run check` passes. `npm run build` produces correct exports in `dist/index.d.ts`. Confirm autocomplete works on `hre.fhevm.userDecryptEuint(...)`.

Apply to all other relevant occurences of such patterns in the codebase.

### 5.3 Internal Code Cleanup (Audit 1.4 + 2.3 + 2.4 + 2.5)

Remove dead code, deduplicate utilities, eliminate exception-based control flow.

**Files:** `src/internal/constants.ts`, `src/internal/hook-handlers/network.ts`, `src/internal/hook-handlers/hre.ts`, `src/internal/FhevmEnvironment.ts`, `src/internal/type-guards.ts` (new), `test/internal/constants.test.ts`, `test/e2e/type-guards.ts`

**A. Remove 14 dead constants (Audit 1.4):**
- Keep only the 4 used constants: `FHEVM_HANDLE_VERSION`, `FHEVM_SOLIDITY_PACKAGE.name`, `.configFile`, `.configContractName`
- Remove: `PRIVATE_KEY_KMS_SIGNER`, `PRIVATE_KEY_COPROCESSOR_SIGNER`, `HARDHAT_RELAYER_SIGNER_INDEX`, `DECRYPTION_ADDRESS`, `INPUT_VERIFICATION_ADDRESS`, `KMS_THRESHOLD`, `INPUT_VERIFIER_THRESHOLD`, `HARDHAT_PLUGIN_NAME`, `FHEVM_MOCK_UTILS_PACKAGE_NAME`, `SOLIDITY_COVERAGE_PACKAGE_NAME`, `TRACE_DECRYPTION_REQUEST_EVENTS`, `DEVELOPMENT_NETWORK_CHAINID`, `FHEVM_HOST_CONTRACTS_PACKAGE`, `ZAMA_FHE_RELAYER_SDK_PACKAGE`
- Remove test cases that only validated dead constant values
- Keep `Object.freeze()` calls for remaining constants

**B. Replace exception-based control flow (Audit 2.3):**
- In `getFhevmApiOrUndefined`: replace the try/catch on `ASSERTION_ERROR` with a direct `undefined` check (e.g., `fhevmContext.fhevmEnv === undefined`)
- May require exposing `getOrUndefined()` on the context object or storing the value for direct access
- Verify works for all 5 call sites (~lines 273, 332, 486, 626, 736)

**C. Deduplicate `isRecord` (Audit 2.4):**
- Create `src/internal/type-guards.ts` with a single `isRecord` export
- Replace all 4 copies (`FhevmEnvironment.ts`, `network.ts`, `test/internal/FhevmEnvironment.test.ts`, `test/e2e/type-guards.ts`) with imports
- Evaluate whether type guards can be eliminated entirely by improving upstream typing

**D. Consolidate integer-parsing (Audit 2.5):**
- Create a single `parseNonNegativeSafeIntegerOrUndefined` in a shared util
- Replace `parseNonNegativeSafeInteger`, `parseBlockNumber`, `parseChainId` with wrappers or direct calls
- Explore whether these checks can be avoided with better upstream types

**Verification:** `npm run check` passes. Grep for each removed constant — zero hits in `src/`. Grep for `isRecord` definitions in `src/` — exactly one. No try/catch on `ASSERTION_ERROR` in `network.ts`.

### 5.4 Test Performance & Helper Consolidation (Audit 3.9 + 3.10)

Reduce test runtime and code duplication in the E2E operator test infrastructure.

**Files:** `test/e2e/operator-scenarios.ts`, `test/e2e/operator-test-definition.ts`, `test/e2e/hre-bootstrap.ts`, `test/e2e/operators-*.test.ts`

**A. Cache HRE + compilation per file (Audit 3.9):**
- Refactor `before()` hooks in operator test files to share a single HRE creation + compilation per file (or per `describe` block) rather than per `it()` case
- Use `before` (suite-level) for HRE + compilation, only deploy fresh contracts per test case
- This eliminates the main contributor to test suite runtime: ~72 separate HRE creations + compilations

**B. Reduce function explosion in operator helpers (Audit 3.10):**
- `operator-scenarios.ts` has 15 exported functions (5 categories x 3 widths) — replace with 5 generic exports that accept a type config parameter
- `operator-test-definition.ts` has 12 trivial wrapper exports (4 categories x 3 widths) — replace with 4 generic exports
- Update all test files that import these helpers
- Deduplicate `EboolOperatorScenario`, `UnaryEuint*OperatorScenario`, `SelectEuint*OperatorScenario` types into shared generics (Audit 4.7)

**Verification:** `npm run check` passes. Measure test run time before and after — expect measurable speedup from shared HRE. `operator-scenarios.ts` exports ≤ 5 functions. `operator-test-definition.ts` exports ≤ 4 functions.

### Deliverables

- [ ] **CRITICAL:** Compile lock has timeout + stale detection + `.gitignore` entry (5.1A)
- [ ] **CRITICAL:** Coprocessor cleanup in test teardown, no parallel corruption (5.1B)
- [ ] **CRITICAL:** Zero `unknown` types in `HardhatFhevmRuntimeEnvironment` (5.2A)
- [ ] `userDecrypt` uses options object instead of 8 positional params (5.2B)
- [ ] `HardhatFhevmError` and task names exported from `src/index.ts` (5.2C)
- [ ] `handleEvmRevert` removed from public interface (5.2D)
- [ ] All tests have timeouts, no silent hangs (5.1C)
- [ ] `testing.ts` has unit tests (5.1D)
- [ ] 14 dead constants removed, no orphan tests (5.3A)
- [ ] No exception-based control flow in hot path (5.3B)
- [ ] `isRecord` deduplicated to one location (5.3C)
- [ ] Integer-parsing consolidated (5.3D)
- [ ] Operator test setup shared per file, helper function explosion reduced (5.4)
- [ ] `npm run typecheck` and `npm run test` pass after every step
- [ ] **Quality gate:** Zero `unknown` in public API, zero dead constants, zero stale locks

## Phase 6: Plugin API Fix — `connection.fhevm` & Mock Auto-Setup

### Context

Writing user-facing documentation revealed that the plugin's consumer API is
broken. The README promises `const { ethers, fhevm } = await network.connect()`
but this does not work: `fhevm` is only on `hre`, mock infrastructure is never
auto-deployed, and `initializeCLIApi()` is a no-op.

The v3 plugin has zero live consumers. Every decision should optimize for
correctness and simplicity — no backward compat, no deprecation ceremonies.

** Go read the detailed spec:** `scripts/smithers-hh-v3/prompts/PRD_PLUGIN_FIX.md`

### CRITICAL: Research-First

This PRD describes outcomes, not exact implementations. The research step MUST:

- Read `@nomicfoundation/hardhat-ethers` v4 source as the reference pattern
- Audit every use of `hre.fhevm` / `hre["fhevm"]` across src/ and test/
- Identify all constants, addresses, and setup logic in test files that belong
  in `src/`
- Identify all dead code paths that can be deleted
- Propose the cleanest solution — no legacy accommodations

### Goals

- `const { ethers, fhevm } = await network.connect()` works
- Mock FHE infrastructure auto-deployed on first mock-network connection
- Delete `hre.fhevm` entirely (not live, wrong pattern for HH v3)
- Delete `initializeCLIApi()` entirely (no-op, never published)
- Move all infrastructure code from test files into `src/`
- Define all constants in `src/internal/constants.ts` (like v2 plugin does)
- Delete `test/e2e/mock-fhevm-infrastructure.ts` (logic moves to `src/`)

### 6.1 Research & Cleanup Audit

Audit the codebase before writing any code:

- Map every `hre.fhevm` / `hre["fhevm"]` usage → all change to `connection.fhevm`
- List constants in test files that belong in `src/internal/constants.ts`
- List functions in `test/e2e/mock-fhevm-infrastructure.ts` and
  `test/e2e/scenario-helpers.ts` that move to `src/`
- Identify dead code: `initializeCLIApi()`, `withProviderConnection()` fallback,
  `getLatestProvider()` cache, `handleEvmRevert` on public interface
- Identify type-safety gaps: `unknown`, casts, runtime checks replaceable by types

Produce a migration checklist.

### 6.2 Move Infrastructure to `src/`

**Files:** `src/internal/constants.ts`, `src/internal/mock-infrastructure.ts`
(NEW), `package.json`

**A.** Consolidate all constants in `src/internal/constants.ts`:
network addresses, chain IDs, thresholds, private keys — everything the v2
plugin has in its constants that the v3 plugin needs. Reference:
`packages/hardhat-plugin/src/internal/constants.ts`. Don't blindly copy — only
port what's needed.

**B.** Create `src/internal/mock-infrastructure.ts`:
Extract deployment logic from `test/e2e/mock-fhevm-infrastructure.ts`. Uses
constants from `src/internal/constants.ts`. Accepts typed provider, not
`unknown`.

**C.** Delete `test/e2e/mock-fhevm-infrastructure.ts` entirely. Tests use
auto-setup.

**D.** Add `@fhevm/host-contracts` as a dependency in `package.json`.

**Verification:** All constants live in `src/`. No infrastructure code in test files.

### 6.3 Implement `connection.fhevm`

**Files:** `src/type-extensions.ts`, `src/internal/hook-handlers/hre.ts`,
`src/internal/hook-handlers/network.ts`

**A.** Replace `"hardhat/types/hre"` augmentation with `"hardhat/types/network"`
augmentation — `fhevm` on `NetworkConnection`, not on `HardhatRuntimeEnvironment`.

**B.** HRE hook: keep creating `FhevmEnvironment`, store in `fhevmContext`.
Remove `hre["fhevm"] = ...`.

**C.** Network `newConnection` hook: inject `fhevm` from `fhevmContext` onto
connection, call `ensureMockInfrastructure()`. If `fhevmContext.fhevmEnv` is
undefined, throw (programming error, not runtime condition).

**D.** Update all E2E tests: `hardhatRuntimeEnvironment["fhevm"]` →
`networkConnection["fhevm"]`.

**Verification:** `const { fhevm } = await network.connect()` typechecks and works.

### 6.4 Auto-Setup with Bytecode Verification

**Files:** `src/internal/mock-infrastructure.ts`,
`src/internal/hook-handlers/network.ts`

**A.** Idempotency: verify **exact deployed bytecode** at each address, not
just "some code exists." Wrong bytecode → re-deploy all.

**B.** Mock network detection: use `hardhat_metadata` RPC (only exists in
Hardhat runtime). Real networks skip auto-setup entirely.

**C.** Wire into `newConnection` after `fhevm` injection.

**Verification:** Fresh test with no manual setup → encrypt/compute/decrypt works.

### 6.5 Delete Dead Code

- `initializeCLIApi()` — delete from interface and implementation
- `hre.fhevm` type extension — deleted (replaced by `connection.fhevm`)
- `withProviderConnection()` fallback — evaluate if still needed now that
  provider is always on the connection
- `getLatestProvider()` / `setLatestProvider()` / `clearLatestProvider()` —
  evaluate elimination: `onRequest` hook already receives `networkConnection`
- `handleEvmRevert` on public interface — move to internal only
- Task actions calling `initializeCLIApi()` — remove the call
- `test/e2e/mock-fhevm-infrastructure.ts` — already deleted in 6.2

### 6.6 Update All Tests

- Remove all `setupMockInfrastructure()` calls from E2E tests
- Change `hardhatRuntimeEnvironment["fhevm"]` → `networkConnection["fhevm"]`
- Simplify `withE2EFixtureNetworkConnection` — pass only `networkConnection`
- Get coprocessor via `getActiveMockCoprocessor()` for direct handle queries
- Add unit tests for new `newConnection` behavior and auto-setup
- Add integration test: zero-config encrypt → compute → decrypt

### 6.7 Update README and Docs

- README: fix `ZamaConfig` → `ZamaEthereumConfig`, validate example works
- Docs: remove all `initializeCLIApi()` mentions, remove all `hre.fhevm` references
- Add note: mock infrastructure auto-deployed in Hardhat mode

### Deliverables

- [ ] **CRITICAL:** `const { ethers, fhevm } = await network.connect()` works (6.3)
- [ ] **CRITICAL:** Mock infrastructure auto-deployed on first mock-mode connection (6.4)
- [ ] **CRITICAL:** `hre.fhevm` deleted — `connection.fhevm` is the only access (6.3)
- [ ] `initializeCLIApi()` deleted from interface and implementation (6.5)
- [ ] All constants in `src/internal/constants.ts`, not in test files (6.2A)
- [ ] `test/e2e/mock-fhevm-infrastructure.ts` deleted (6.2C)
- [ ] Auto-setup verifies exact bytecode, not just code existence (6.4A)
- [ ] Zero `hre.fhevm` / `hre["fhevm"]` references in codebase (6.3D + 6.6)
- [ ] E2E tests exercise auto-setup path (no manual setup) (6.6)
- [ ] README example works end-to-end without modification (6.7)
- [ ] `npm run typecheck` and `npm run test` pass
- [ ] **Quality gate:** Zero test-only infrastructure code, zero `hre.fhevm` references, README test validates

## Quality Criteria

- [ ] tsc builds without errors
- [ ] tsc --noEmit passes
- [ ] All tests pass (unit + E2E)
- [ ] No v2 API imports remain in v3 plugin
- [ ] ESM imports with .js extensions throughout
- [ ] `connection.fhevm` is the only consumer-facing API (no `hre.fhevm`)
- [ ] MockCoprocessor and FhevmEnvironment internals minimally changed
- [ ] @fhevm/mock-utils shared between v2 and v3 plugins
- [ ] README documents installation, configuration, and a working tutorial
- [ ] **E2E tests exercise the full encrypt → compute → decrypt pipeline**
- [ ] **CRITICAL:** Every E2E test uses `userDecryptEuint()` or `publicDecryptEuint()` and asserts actual computation results
- [ ] **CRITICAL:** Zero E2E tests assert `encryptedResult === 0` without decryption
- [ ] **CRITICAL:** All fixture contracts use real FHE operations from `@fhevm/mock-utils`, not plaintext arithmetic
