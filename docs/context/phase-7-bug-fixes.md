# Phase 7 Bug-Fixes Context ([pass 1/5] phase-7-bug-fixes)

## Scope
This document captures implementation context for **PHASE 7: Bug-fixes** in the
Hardhat v2 -> v3 migration of `@fhevm/hardhat-plugin`.

Phase-7 theme from PRD:
- remove silent fallbacks and passthrough behavior that hides failures
- enforce ACL on mock user decrypt paths
- throw explicit errors when preconditions are missing
- add unit and E2E coverage for the fixes

## Source Material Read
- `scripts/smithers-hh-v3/prompts/prd.md` (Phase 7 section)
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin-v3/src/index.ts`
- `packages/hardhat-plugin-v3/src/type-extensions.ts`
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- `packages/hardhat-plugin-v3/src/internal/tasks/index.ts`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `packages/mock-utils/src/fhevm/contracts/ACL.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config-validation.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

## PRD Extract: Phase 7 Fix Targets
- P1: ACL enforcement bug in mock `userDecryptEuint` path (user/signer arg accepted but ignored).
- P1: `network.ts` user/public decrypt should throw when ACL metadata is missing.
- High severity state-safety fixes in `FhevmEnvironment.ts`:
  - `handleEvmRevert` should throw if mock coprocessor is unavailable
  - `assertCoprocessorInitialized` should throw if provider/config is unavailable
  - `getCoprocessorConfig` should throw instead of returning a zero-address fallback
- Medium severity request-handler fixes in `network.ts`:
  - invalid payload paths should throw (not passthrough)
  - missing `fhevmApi` paths should throw (not passthrough)
  - missing mock coprocessor paths should throw (not passthrough)
  - input-proof ACL check should use strict ACL address retrieval/validation

## Requested Directory Inventories

### v2 plugin source (`packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal/`
- `internal/ConfigExtender.ts`
- `internal/EnvironmentExtender.ts`
- `internal/FhevmEnvironment.ts`
- `internal/FhevmExternalAPI.ts`
- `internal/ProviderExtender.ts`
- `internal/provider/FhevmProviderExtender.ts`
- `tasks/builtin-tasks.ts`
- `tasks/fhevm.ts`
- `task-names.ts`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 source
Requested path in prompt:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present)

Resolved path:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Key API roots:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager`

### mock-utils source (`packages/mock-utils/src`)
- `index.ts`
- `fhevm/userDecrypt.ts`
- `fhevm/MockFhevmInstance.ts`
- `fhevm/relayer/methods.ts`
- `fhevm/contracts/ACL.ts`
- `fhevm/coprocessor/MockCoprocessor.ts`
- `fhevm/db/FhevmDBMap.ts`
- `ethers/FhevmMockProvider.ts`

## v2 Baseline Entry Point
Source: `packages/hardhat-plugin/src/index.ts`

v2 integration is imperative:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task registration via `./tasks/builtin-tasks` and `./tasks/fhevm`
- side-effect type augmentation via `./type-extensions`

Related behavior:
- `EnvironmentExtender.ts` uses `lazyObject` and sets `env.fhevm`.
- `ProviderExtender.ts` returns `FhevmProviderExtender` wrapper.
- `FhevmProviderExtender.ts` handles RPC interception and `evm_revert` sync.
- `FhevmExternalAPI.ts` delegates decrypt flows to mock-utils decrypt APIs.

## Hardhat v2 -> v3 API Mapping Anchors
- `extendConfig` -> plugin `hookHandlers.config` (`types/hooks.ts`)
- `extendEnvironment` -> plugin `hookHandlers.hre.created` (`types/hooks.ts`)
- `extendProvider`/wrapper interception -> `hookHandlers.network.onRequest`
  (`network-manager/type-extensions/hooks.ts`)
- imperative task overrides -> declarative tasks via `task()/overrideTask()/emptyTask()`
  and `.build()` (`internal/core/config.ts`, `types/tasks.ts`, `tasks/builders.ts`)
- plugin entrypoint -> declarative `HardhatPlugin` object with lazy hook factories
  (`types/plugins.ts`, `internal/core/config-validation.ts`)
- runtime type extensions:
  - HRE extension target is `hardhat/types/hre`
  - connection extension target is `hardhat/types/network`

## Current v3 Hotspot Files For Phase 7

### `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
- `handleEvmRevert` currently returns when no active mock coprocessor.
- `assertCoprocessorInitialized` currently returns when provider/config is unavailable.
- `getCoprocessorConfig` currently returns `ZERO_COPROCESSOR_CONFIG` fallback.
- `userDecryptEuint` currently ignores user/signer/options and directly reads cleartext.

### `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- several relayer/getClearText handlers parse invalid payloads as passthrough.
- missing API or mock-coprocessor states often passthrough instead of throwing.
- ACL address check in input-proof flow is soft when metadata path is absent.

### `packages/hardhat-plugin-v3/src/internal/hook-handlers/hre.ts`
- owns fhevm environment lifecycle and is a dependency for all network handler checks.

### `packages/hardhat-plugin-v3/src/type-extensions.ts`
- confirms consumer surface is `connection.fhevm` on `NetworkConnection`.

## Mock-Utils ACL/Decrypt References

### `packages/mock-utils/src/fhevm/userDecrypt.ts`
- `userDecryptHandleBytes32` enforces signature and contract-address list integrity.
- typed inputs include signer and handle/contract pairs.

### `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `verifyUserACLPermissions` checks `persistAllowed(handle, user)` and
  `persistAllowed(handle, contractAddress)` and throws on violations.
- `verifyPublicACLPermissions` checks `isAllowedForDecryption(handle)`.

### `packages/mock-utils/src/fhevm/contracts/ACL.ts`
- wrapper exposes `checkIsAllowedForDecryption` and ACL contract accessors.

### `packages/mock-utils/src/fhevm/relayer/methods.ts`
- canonical RPC method constants used by network hook dispatch:
  - `fhevm_relayer_metadata`
  - `fhevm_relayer_v1_user_decrypt`
  - `fhevm_relayer_v1_public_decrypt`
  - `fhevm_relayer_v1_input_proof`
  - `fhevm_getClearText`

## Phase 7 Implementation Guidance (Next Step)
- Replace passthrough/silent returns with `HardhatFhevmError` throws for invalid state/input.
- Route mock user decrypt checks through ACL-aware verification path (mock-utils parity).
- Add/update tests in:
  - `packages/hardhat-plugin-v3/test/internal/FhevmEnvironment.test.ts`
  - `packages/hardhat-plugin-v3/test/internal/hook-handlers/network.test.ts`
  - relevant E2E ACL decrypt scenarios under `packages/hardhat-plugin-v3/test/e2e/`

## Phase 7 Findings on Disrepancies of behavior:

# Control Flow Discrepancies: v2 vs v3

**Analysis Date:** 2026-02-16
**Scope:** Behavioral differences in control flow (errors, validation, setup, fallbacks) across all major flows
**Focus:** NOT code structure, but control flow behavior

---

## Executive Summary

This document aggregates control flow discrepancies between v2 (hardhat-plugin) and v3 (hardhat-plugin-v3) implementations across 8 major flows:

1. **EIP712 Signature Verification**
2. **userDecrypt (User Decryption)**
3. **publicDecrypt (Network/Public Decryption)**
4. **InputVerif (Input Verification)**
5. **Reencryption**
6. **Encryption/Handle Creation**
7. **ACL/Permissions**
8. **Random Number Generation (PRNG)**

### Critical Findings

| Flow | Severity | Key Discrepancy |
|------|----------|----------------|
| **publicDecrypt** | 🔴 CRITICAL | v3 bypasses ACL permission checks entirely |
| **Reencryption** | 🔴 CRITICAL | v3 removes all security layers (ACL, signatures, expiry) |
| **userDecrypt** | 🟠 HIGH | v3 makes unnecessary network calls with invalid inputs (fail-late vs fail-fast) |
| **EIP712** | 🟠 HIGH | v3 delegates verification without explicit guard |
| **Encryption** | 🟡 MEDIUM | v3 defers errors to encrypt() time |
| **ACL Mock** | 🟡 MEDIUM | v2 mock doesn't enforce isAllowedForDecryption, v3 does |
| **InputVerif** | 🟢 LOW | Identical behavior (but both have silent verification gap) |
| **Random** | 🟢 LOW | Identical behavior (but both have bounded random bug) |

---

## 1. EIP712 Signature Verification

**Agent Output:** `/Users/msaug/zama/fhevm-mocks/.claude/cache/agents/scout/output-20260216-102811.md`

### Control Flow Differences

| Aspect | v2 | v3 |
|--------|----|----|
| **Verification Location** | Explicit call in `FhevmProviderExtender.ts:227-236` | Delegated to `fhevmApi.userDecrypt()` (no explicit call in hook handler) |
| **Error Propagation** | Direct path (Provider → User) with immediate `FhevmError` | Indirect path through multiple layers (Hook → FhevmEnvironment → MockCoprocessor → User) |
| **Guard Mechanism** | Cannot skip verification (explicit guard) | Could silently fail if internal implementation changes |
| **Edge Case** | N/A | Passes empty `privateKey: ""` (line 347) - potential issue |

### What Breaks Differently

- **v2:** Signature verification is **structurally enforced** at the provider layer
- **v3:** Verification is **contractually assumed** - the hook handler delegates without verification at hook layer

### Silent Failure Risk

- **v2:** None - all errors thrown explicitly
- **v3:** Possible if internal API doesn't verify or verification is optional/configurable

### Recommendation

Verify that `FhevmEnvironment.userDecrypt()` in v3 actually calls signature verification internally, as the hook layer has no guard against missing verification.

---

## 2. userDecrypt (User Decryption)

**Agent Output:** `/Users/msaug/zama/fhevm-mocks/.claude/cache/agents/scout/output-20260216-102937-userDecrypt-flow.md`

### Control Flow Differences

| Aspect | v2 | v3 | Impact |
|--------|----|----|--------|
| **Validation Order** | 10 validation steps BEFORE network call | Only 2 validations BEFORE coprocessor query | v3 makes unnecessary network calls |
| **Timestamp Validation** | `checkDeadlineValidity()` before decryption | No timestamp/expiry validation | Invalid requests accepted |
| **Contract Address Limits** | Max 10 contracts enforced | No limit | Unbounded arrays accepted |
| **Keypair Format** | Validates 80-char hex format | Always uses ZERO_HASH | Tests use invalid crypto materials |
| **ACL Checks** | Validates permissions before decryption | No ACL checks (defers to coprocessor) | Permission errors detected late |
| **Handle Validation** | Validates BEFORE decryption attempt | Validates AFTER decryption attempt | Wasted operations |

### Missing Production Validations in v3 Mock

❌ No timestamp/expiry validation
❌ No contract address limit enforcement
❌ No keypair format validation
❌ No ACL permission checks before decryption

**Risk:** Tests pass with invalid parameters that would fail on real relayer.

### Error Handling Differences

- **v2:** Distinguishes "missing key" vs "wrong type" errors
- **v3:** Only checks for empty cleartext (`"0x"`)

### Setup Requirements

- **v2:** Requires valid 80-char hex keypairs, real EIP-712 signatures
- **v3:** Accepts ZERO_HASH keypairs, no signature validation in mock

### Silent Failure Risks

- **v3:** No type validation before `BigInt()` conversion
- **v3:** No ACL checks (defers to coprocessor)

### Edge Cases

| Scenario | v2 | v3 |
|----------|----|----|
| Wrong address/permissions | Checks proactively | Relies on coprocessor |
| Expired timestamps | Throws immediately | Accepts any timestamp |
| Too many contracts | Enforces max 10 | No limit |

### Recommendations

1. Restore validation functions to v3 mock for production parity
2. Move handle validation before coprocessor query
3. Add keypair format validation
4. Enforce timestamp and contract address limits
5. Add ACL permission checks

---

## 3. publicDecrypt (Network/Public Decryption)

**Agent Output:** `/Users/msaug/zama/fhevm-mocks/.claude/cache/agents/scout/output-publicDecrypt-control-flow-<timestamp>.md`

### Architecture Difference

- **v2:** Multi-layered security flow with ACL permission checks and KMS signature verification
- **v3:** Direct database query with minimal validation - no security layers

### Network Key Concept

The "network key" isn't a configuration value but an **architectural concept** in v2:
- v2 uses KMS signers with threshold signature verification
- v3 has **no network key infrastructure** - it doesn't exist at all

### Critical Control Flow Discrepancies

| Aspect | v2 | v3 |
|--------|----|----|
| **ACL Permission** | ✓ Enforces `isAllowedForDecryption()` check (throws if denied) | ✗ **No ACL check** - silent security gap |
| **Signature Verification** | ✓ Requires KMS threshold signatures (throws if not met) | ✗ **No signature verification** - concept doesn't exist |
| **Hardhat Node Protection** | ✓ Explicit check throws error | ✗ **No check** - undefined behavior |
| **RPC Methods** | `RELAYER_V1_PUBLIC_DECRYPT` (6-step flow) | `FHEVM_GET_CLEAR_TEXT` (1-step direct query) |
| **Error Handling** | ACL denial, threshold failure, permission errors | Only handle format and missing value errors |

### What Breaks Differently

| Scenario | v2 Behavior | v3 Behavior |
|----------|-------------|-------------|
| Non-public handle | Throws ACL error | Returns cleartext (security gap) |
| KMS unavailable | Throws threshold error | N/A (no KMS concept) |
| Missing handle | ACL check fails | Throws "No decrypted value found" |
| Empty array | Full validation | Early return (skips checks) |
| Hardhat node context | Explicit error | Undefined (may succeed) |

### Critical Gap

**🔴 v3 allows decrypting any handle in the database, regardless of ACL permissions.** This is a fundamental security difference, not a bug - it's by design for direct mock testing.

---

## 4. InputVerif (Input Verification)

**Agent Output:** `/Users/msaug/zama/fhevm-mocks/.claude/cache/agents/scout/input-verification-flow-comparison-1771237775.md`

### Key Finding

✓ **VERIFIED:** Both v2 and v3 use **identical core input verification logic** from the shared `@fhevm/mock-utils` package.

### Control Flow Differences: **NONE**

| Aspect | v2 | v3 | Difference |
|--------|----|----|------------|
| **Error handling** | Throws on invalid signatures, threshold not reached, missing handles | Same | None |
| **Edge cases** | Duplicate signers rejected, uninitialized domain fails | Same | None |
| **Setup requirements** | InputVerifier deployment + coprocessor signers | Same | None |
| **Fallbacks** | No skip verification mode | Same | None |
| **Silent failures** | inputProof bytes not validated in event handler | Same | **Identical gap** |

### Critical Finding: Silent Verification Gap (Both Versions)

**Both v2 and v3 skip actual proof verification** in the `VerifyInput` event handler:

```typescript
// packages/mock-utils/src/fhevm/coprocessor/CoprocessorEventsHandler.ts:558
private async verifyInput(eventArgs: object) {
  const inputProofBytes: string = eventArgs[3];  // <-- NEVER VALIDATED

  // Only checks handle exists in DB
  await this.#db.queryHandleBytes32(inputHandleBytes32);

  // inputProofBytes is IGNORED - no signature verification
}
```

**Signature verification DOES happen** but only client-side during encryption:
```typescript
// packages/mock-utils/src/fhevm/MockRelayerEncryptedInput.ts:302
this.#inputVerifier.verifySignatures(/* ... */);  // Client-side only
```

### What Breaks Differently: **NOTHING**

The behavioral differences are **zero**. The only architectural difference is:
- **v2:** Provider-level RPC interception (`FhevmProviderExtender`)
- **v3:** API-level wrapper (`FhevmEnvironment.createEncryptedInput()`)

Both architectures call the same underlying verification code with identical control flow.

### Validation Present/Absent

| Validation | Status | Location |
|------------|--------|----------|
| ✓ EIP-712 signature validation | **Present** | Client-side during `encrypt()` |
| ✓ Threshold check | **Present** | Client-side via `verifySignatures()` |
| ✓ Handle existence in DB | **Present** | Coprocessor-side in `verifyInput()` |
| ✗ Proof signature verification | **Absent** | Should be in coprocessor `verifyInput()` |
| ✗ Clear text vs ciphertext validation | **Absent** | Not implemented |
| ✗ Replay attack protection | **Absent** | No nonce/timestamp tracking |

### Recommendation

**HIGH PRIORITY:** Implement server-side proof verification in `CoprocessorEventsHandler.verifyInput()` to validate the `inputProofBytes` parameter by:
1. Extracting signatures from proof bytes
2. Calling `InputVerifier.verifySignatures()`
3. Validating handle matches proof structure

This gap exists in **both v2 and v3** identically.

---

## 5. Reencryption (userDecrypt for Third Party)

**Agent Output:** `/Users/msaug/zama/fhevm-mocks/.claude/cache/agents/scout/output-20260216-102919.md`

### Architecture Difference

- **v2:** Production security model with comprehensive validation
- **v3:** Testing/mock model with minimal validation

### Control Flow Discrepancies

| Aspect | v2 | v3 |
|--------|----|----|
| **ACL Permission Checks** | ✓ Full ACL (user + contract) | ✗ No ACL checks |
| **Signature Verification** | ✓ EIP-712 signature verification | ✗ No signature verification |
| **Time-Bound Validity** | ✓ Expiry enforcement | ✗ No validity windows |
| **Contract Allowlists** | ✓ Max 10 contracts | ✗ No contract allowlists |
| **Handle Validation** | ✓ Comprehensive | ⚠️ Basic only |
| **Error Types** | 8+ explicit error types | 3 error types (silent failures) |

**v2 Location:** `/packages/mock-utils/src/fhevm/MockFhevmInstance.ts:383-468`
**v3 Location:** `/packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts:662-695`

### What Breaks Differently

1. **Permission Validation:** v2 checks `acl.persistAllowed(handle, user)` and `acl.persistAllowed(handle, contract)`. v3 bypasses ACL entirely - **silent permission bypass**.

2. **Signature Authentication:** v2 requires EIP-712 signatures and verifies signer identity. v3 has no authentication - **anyone can query**.

3. **Expiry Enforcement:** v2 validates `startTimestamp + durationDays` and rejects expired requests. v3 has no time bounds - **requests never expire**.

4. **Contract Allowlists:** v2 restricts decryption to pre-approved contracts (max 10). v3 accepts any contract address - **open access**.

5. **Error Behavior:** v2 throws explicit errors for permission/signature/expiry failures. v3 succeeds silently if handle exists - **security tests will pass incorrectly**.

### Migration Risk

**Code expecting v2 security will break silently in v3:**
- Permission tests will pass (v3 doesn't check permissions)
- Signature tests will pass (v3 doesn't validate signatures)
- Expiry tests won't work (v3 has no expiry concept)
- Allowlist tests won't work (v3 accepts all contracts)

**Bottom line:** v3 is a **test-only mock** that removes production security. Using v3 patterns in v2 production code will require adding ACL setup, signature generation, validity windows, and contract allowlists.

---

## 6. Encryption/Handle Creation

**Agent Output:** `/Users/msaug/zama/fhevm-mocks/.claude/cache/agents/scout/output-1771237768.md`

### Control Flow Differences

| Aspect | v2 | v3 |
|--------|----|----|
| **Initialization** | Requires explicit `initializeCLIApi()` call | Lazy connection-based (no explicit init) |
| **Error Timing** | Fails immediately if instance undefined | Fails at `encrypt()` time with clear error |
| **Validation** | Eager validation at builder creation | Deferred validation until `encrypt()` call |
| **Coprocessor Check** | Implicit during contract execution (reverts) | Explicit pre-execution via `assertCoprocessorInitialized()` |
| **Provider Check** | Implicit handling | Explicit "Unable to access network provider" |

### What Breaks Differently

| Scenario | v2 | v3 |
|----------|----|----|
| No initialization | Immediate crash (undefined instance) | Deferred error at `encrypt()` |
| Uninitialized contract | Transaction revert | TypeScript assertion before call |
| Provider unavailable | Implicit handling | Explicit error message |
| Invalid operations | Mixed eager/runtime errors | Deferred to `encrypt()` call |

### Solidity-Level Behavior

**IDENTICAL**: Both use same `@fhevm/solidity` library. `FHE.asEuintXX()` has identical control flow and error handling. No differences in overflow, zero values, or type casting behavior.

### Migration Requirements

- Remove `initializeCLIApi()` calls
- Adopt `network.connect()` pattern
- Add explicit `assertCoprocessorInitialized()` checks
- Handle deferred validation errors at `encrypt()` time

---

## 7. ACL/Permissions

**Agent Output:** `/Users/msaug/zama/fhevm-mocks/.claude/cache/agents/scout/output-1771237753.md`

### Core Discovery

**Both v2 and v3 use the exact same ACL contract** (version 0.10.0 from `@fhevm/host-contracts`). The on-chain behavior is identical.

### Critical Control Flow Differences

**1. Public Decryption Enforcement** ✓ VERIFIED
- **v2 mock:** Does NOT check `isAllowedForDecryption`
- **v3 mock:** Actively checks and throws `FhevmError` if handle not allowed for decryption
- Location: `/packages/mock-utils/src/fhevm/MockFhevmInstance.ts:539-547`

**2. User Decryption ACL Bug** (Phase 7 Fix)
- **v2:** User/signer argument accepted but ACL checks ignored (BUG)
- **v3:** Fixed to enforce ACL on user decrypt paths
- Referenced in Phase 7 PRD as P1 priority fix

**3. Error Messaging**
- **v2:** Silent passthroughs in mock environment
- **v3:** Explicit errors when ACL metadata missing (Phase 7 goal)

### Edge Cases (Both Versions Behave Identically)

| Edge Case | Behavior |
|-----------|----------|
| **Invalid addresses** | No validation - zero address, self-permission, contract permission all allowed |
| **Double allow** | Idempotent (no error) |
| **Missing handles** | Reverts with `SenderNotAllowed` if caller lacks permission |
| **Uninitialized handle** | Silent fallback to zero value (FHE library behavior, not ACL) |
| **Empty decryption list** | Reverts with `HandlesListIsEmpty` |
| **Denied caller** | Always reverts with `SenderDenied` |
| **Paused contract** | All state-changing ops revert with `EnforcedPause` |
| **Transient storage** | No automatic cleanup - manual via `cleanTransientStorage()` |

### No Silent ACL Failures at Contract Level

The ACL contract has **robust validation** - all permission checks revert with clear error codes:
- `SenderDenied` - caller on deny list
- `SenderNotAllowed` - caller lacks permission to grant permission
- `HandlesListIsEmpty` - empty array passed to `allowForDecryption`
- `EnforcedPause` - contract paused

**Silent failures only exist in:**
- FHE library (uninitialized handle → creates zero value)
- v2 mock (ACL not enforced on decrypt paths)

---

## 8. Random Number Generation (PRNG)

**Agent Output:** `/Users/msaug/zama/fhevm-mocks/.claude/cache/agents/scout/output-rand-control-flow-1739734800.md`

### Key Finding

**There are NO control flow differences between v2 and v3** - both versions use the identical:
1. Solidity library (`@fhevm/solidity/lib/FHE.sol`)
2. Mock implementation (`packages/mock-utils/src/fhevm/coprocessor/CoprocessorEventsHandler.ts`)

### Key Behavioral Characteristics (Both Versions)

**Error Handling:**
- No initialization checks (always works)
- No entropy validation
- Only type mismatches are caught

**Edge Cases:**
- First call works immediately
- `upperBound=0` or `upperBound=1` produce degenerate results
- Reverted calls don't poison state

**Setup Requirements:**
- Coprocessor contract must be configured
- ACL permissions required
- No RNG initialization needed

### Silent Failures (Bugs in Both)

1. **Seed parameter ignored** - `seedBytes16` is read from events but never used for generation
2. **Bounded random incorrect** - Uses `getRandomBigInt(log2(upperBound))` which generates values in `[0, nextPowerOf2)` not `[0, upperBound)`
3. **No bound validation** - Edge cases like 0 or 1 aren't handled

---

## Migration Impact Matrix

| Flow | Migration Complexity | Breaking Changes | Testing Impact |
|------|---------------------|------------------|----------------|
| **EIP712** | 🟡 MEDIUM | Verification now delegated | Verify internal verification |
| **userDecrypt** | 🔴 HIGH | Must handle fail-late errors | Add validation at call site |
| **publicDecrypt** | 🔴 CRITICAL | No security in v3 | Cannot migrate security tests |
| **InputVerif** | 🟢 LOW | None (identical) | None |
| **Reencryption** | 🔴 CRITICAL | No security in v3 | Cannot migrate security tests |
| **Encryption** | 🟡 MEDIUM | Remove init, defer errors | Update error handling |
| **ACL** | 🟢 LOW | v3 fixes v2 bug | Tests may need updates |
| **Random** | 🟢 LOW | None (identical) | None |

---

## Recommendations by Priority

### P0 - Critical Security Gaps (v3)

1. **Document v3 as test-only mock** - Not suitable for production-like security testing
2. **publicDecrypt ACL bypass** - Add explicit warning in docs
3. **Reencryption security removal** - Add explicit warning in docs

### P1 - High Priority Fixes

4. **userDecrypt validation order** - Move validations before coprocessor query
5. **EIP712 verification guard** - Add explicit check in hook layer
6. **InputVerif proof validation** - Implement server-side proof verification (affects both v2 and v3)

### P2 - Medium Priority Improvements

7. **Encryption error timing** - Document deferred error behavior in v3
8. **Random bounded generation bug** - Fix incorrect range generation (affects both v2 and v3)
9. **Random seed ignored bug** - Use seed parameter in generation (affects both v2 and v3)

### P3 - Documentation

10. **Migration guide** - Document all behavioral changes
11. **Security model differences** - Clarify when to use v2 vs v3
12. **Test migration patterns** - Provide examples for common migrations

---

## Conclusion

The control flow analysis reveals that v3 is architecturally a **simplified testing/mock framework** rather than a production-equivalent implementation. The removal of security layers (ACL checks, signature verification, time-based validation) makes v3 unsuitable for testing production security behaviors, but appropriate for testing business logic in isolation.

Key architectural shifts:
- **v2:** Security-first with explicit validation
- **v3:** Simplicity-first with deferred validation

Migration requires understanding these tradeoffs and choosing the appropriate testing framework based on what aspects of the system need validation.
