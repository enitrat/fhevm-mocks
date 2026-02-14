# Phase 4 Context: E2E Testing (pass 1/5 - phase-4-e2e)

## ⚠️ CRITICAL STATUS UPDATE ⚠️

**The existing operator tests are FUNDAMENTALLY BROKEN and must be DELETED and rewritten.**

### What's Wrong

All currently implemented operator tests in `packages/hardhat-plugin-v3/test/e2e/operators-*.test.ts`:
1. Use fixture contracts that perform plaintext arithmetic on zero bytes
2. Assert `encryptedResult === 0n` which always passes
3. Never decrypt results, so FHE computation is never validated
4. Provide ZERO functional assurance

**Example of broken test:**
```typescript
// Fixture operates on plaintext (WRONG)
function add_euint8_euint8(bytes32 lhs, bytes32 rhs, ...) external {
    uint8 left = uint8(uint256(lhs));   // Mock handles are 0x0
    uint8 right = uint8(uint256(rhs));  // Mock handles are 0x0
    _resEuint8 = bytes32(uint256(left + right));  // 0 + 0 = 0
}

// Test asserts zero (WRONG)
const encryptedResult = await contract.resEuint8();
assert.equal(BigInt(encryptedResult), 0n);  // ❌ Always passes
```

### Required Pattern (from v2)

```typescript
// Use real FHE operations
const input = hre.fhevm.createEncryptedInput(contractAddress, alice.address);
input.add8(80).add8(123);
const encrypted = await input.encrypt();

await contract.add_euint8_euint8(encrypted.handles[0], encrypted.handles[1], encrypted.inputProof);

// Decrypt and verify computation
const result = await contract.getResult();
const clearResult = await hre.fhevm.userDecryptEuint(FhevmType.euint8, result, contractAddress, alice);
expect(clearResult).to.eq(203);  // ✅ Verifies 80 + 123 = 203
```

### Immediate Actions Required

1. **DELETE** all broken operator tests and helpers
2. **STOP** generating new operator tests until this is fixed
3. **PORT** v2's test contracts that use real FHE operations
4. **REWRITE** tests to follow decrypt-and-assert pattern

See updated PRD sections 4.2, 4.3, 4.4, and 4.7 for complete requirements.

---

## Phase Goal (PRD 4.4-4.6)
This pass captures implementation context for remaining phase-4 E2E work in
`packages/hardhat-plugin-v3`.

From `scripts/smithers-hh-v3/prompts/prd.md`, the remaining deliverables are:
- **4.4 operator coverage** - ALL existing tests must be deleted and rewritten with real FHE operations
- 4.5 randomness tests (including bounded random and snapshot/revert behavior)
- 4.6 ConfidentialERC20 smoke test

Updated status from workflow feedback:
- Phase 4 is approximately **0% complete** (all operator tests are invalid)
- 4.1 README: complete
- 4.2 E2E infrastructure: complete
- 4.3 core FHE flow tests: **NEEDS AUDIT** - may also use broken pattern
- 4.4 operator coverage: **0% complete** (all 8 operators are smoke tests, not functional tests)
- 4.5 randomness: 0% complete
- 4.6 ConfidentialERC20: 0% complete
- Next smallest unit: **DELETE broken tests, then implement first REAL operator test**

## Inputs Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/mock-utils/src/README.md`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`

## Requested Listings

### v2 plugin source
`ls packages/hardhat-plugin/src`:
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

### Hardhat v3 source
Requested path `/Users/msaug/zama/hardhat/v-next/packages/hardhat` is not present.
Current checkout path is `/Users/msaug/zama/hardhat/v-next/hardhat`.

`ls /Users/msaug/zama/hardhat/v-next/hardhat`:
- `/Users/msaug/zama/hardhat/v-next/hardhat/package.json`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/templates/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/test/`

### mock-utils source
`ls packages/mock-utils/src`:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`

## v2 -> v3 API Mapping for Migration Work

### Plugin entrypoint
- v2 entrypoint (`packages/hardhat-plugin/src/index.ts`) uses imperative APIs:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
  - side-effect task imports
- v3 entrypoint should be declarative `HardhatPlugin` default export:
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
  - examples: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`, `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`

### Config/HRE/Network hooks
- Config hooks:
  - v2 `extendConfig` -> v3 `config.extendUserConfig/validateUserConfig/resolveUserConfig`
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- HRE hook:
  - v2 `extendEnvironment` -> v3 `hre.created`
  - reference: `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- Provider interception:
  - v2 `extendProvider` + `ProviderWrapper.request` -> v3 `network.onRequest` (+ `newConnection` / `closeConnection`)
  - references:
    - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
    - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
    - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`

### Task definition API
- v2 task override style in `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- v3 task builders:
  - `task(...).setAction(() => import("./action.js")).build()`
  - `overrideTask(...).setAction(() => import("./override.js")).build()`
  - `emptyTask(...).build()`
- references:
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
  - `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`

## v2 E2E Sources for Remaining Port

### Operators (source corpus)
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

### Randomness
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.fixture.ts`

### ConfidentialERC20 smoke
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.fixture.ts`

## Current v3 E2E Coverage Snapshot

**⚠️ ALL OPERATOR TESTS BELOW ARE BROKEN AND MUST BE DELETED ⚠️**

From `packages/hardhat-plugin-v3/test/e2e`:
- Core flow tests (needs audit for decrypt-and-assert):
  - `aplusb.test.ts` - **AUDIT REQUIRED**: verify uses userDecryptEuint + asserts 203
  - `fhe-counter-public-decrypt.test.ts` - **AUDIT REQUIRED**: verify uses publicDecryptEuint + asserts incrementing values
  - `fhe-counter-user-decrypt.test.ts` - **AUDIT REQUIRED**: verify uses userDecryptEuint + asserts incrementing values
  - `test-acl.test.ts` - **AUDIT REQUIRED**: verify tests both authorized (success) and unauthorized (revert)
  - `test-fhe-not-initialized.test.ts` - **AUDIT REQUIRED**: verify tests assertCoprocessorInitialized revert
- Operators implemented (ALL BROKEN - DELETE):
  - ❌ `operators-arithmetic-add.test.ts` - asserts 0, no decrypt
  - ❌ `operators-arithmetic-sub.test.ts` - asserts 0, no decrypt
  - ❌ `operators-arithmetic-mul.test.ts` - asserts 0, no decrypt
  - ❌ `operators-arithmetic-div.test.ts` - asserts 0, no decrypt
  - ❌ `operators-arithmetic-rem.test.ts` - asserts 0, no decrypt
  - ❌ `operators-comparison-eq.test.ts` - asserts 0, no decrypt
  - ❌ `operators-comparison-ne.test.ts` - asserts 0, no decrypt
  - ❌ `operators-comparison-ge.test.ts` - asserts 0, no decrypt
- Files to DELETE:
  - All `operators-*.test.ts` files
  - `operators-arithmetic-helpers.ts`
  - `operators-comparison-helpers.ts`
  - `fixture-project/contracts/TestOperatorArithmetic.sol`
- Missing operators (to implement AFTER deletion):
  - arithmetic: add, sub, mul, div, rem (5 total - rewrite from scratch)
  - comparison: eq, ne, ge, gt, le, lt (6 total - rewrite from scratch)
  - bitwise: and, or, xor, shl, shr (5 total)
  - special: min, max, neg, not, select (5 total)
- Missing suites:
  - randomness suite (PRD 4.5)
  - ConfidentialERC20 smoke suite (PRD 4.6)

## mock-utils Capabilities to Reuse
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
  - event processing and signature generation for relayer-compatible proofs
- `packages/mock-utils/src/fhevm/db/FhevmDBMap.ts`
  - in-memory DB and deterministic state useful for snapshot/revert tests
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`
  - mock relayer RPC methods used by provider hooks/tests
- `packages/mock-utils/src/index.ts`
  - stable export surface for contracts/relayer/utils imports in E2E tests

## Next Smallest Unit
**DELETE all broken operator tests first**, then audit core flow tests (4.3) to verify
they use decrypt-and-assert pattern. If core flow tests are valid, proceed to rewrite
first operator test using v2's pattern.

Reference v2's `AplusB.ts` for correct E2E test structure with real FHE operations.
