# Internal Audit: `@fhevm/hardhat-plugin-v3`

**Date:** 2026-02-15
**Scope:** Public APIs, internal code quality, test infrastructure, Bun feasibility
**Branch:** `feat/hh-v3-support`
**Test suite:** 121 passing, 0 failing (as of last smithers run)

---

## Priority 1 -- Critical

### 1.1 Stale Compile Lock Causes Deadlock

**Location:** `test/e2e/hre-bootstrap.ts:25-50`

`acquireCompileLock` uses `mkdir` in an infinite `for(;;)` loop with 25ms retries and **no timeout, no max-retry, no stale detection**. The `.compile-e2e-lock` directory currently exists on disk at `test/e2e/fixture-project/.compile-e2e-lock` (left from a crashed run). Any subsequent `npm test` will spin forever.

The directory is also **not in `.gitignore`**, so it could be accidentally committed.

### 1.2 17 `unknown` Types in Public API (Type Regression from v2)

**Location:** `src/types.ts` (lines 78, 82, 119, 126, 129, 149, 162, 182-183, 188, 196-197, 205, 213-214, 219)

The v2 plugin (`packages/hardhat-plugin/src/types.ts`) has concrete types for every parameter. The v3 plugin regressed all of them to `unknown`:

| Parameter | Occurrences | Should be |
|-----------|------------|-----------|
| `user: unknown` | 3 (lines 182, 196, 213) | `ethers.Signer` |
| `options?: unknown` | 6 (lines 183, 188, 197, 205, 214, 219) | `FhevmUserDecryptOptions` / `FhevmPublicDecryptOptions` |
| `handles: readonly unknown[]` | 1 (line 162) | `readonly { handle: string; contractAddress: string }[]` |
| `parseCoprocessorEvents` param + return | 2 (line 78) | `(ethers.EventLog \| ethers.Log)[]` / `CoprocessorEvent[]` |
| `transactionReceipt: unknown` | 1 (line 82) | `ethers.TransactionReceipt` |
| `createEIP712` return | 1 (line 149) | `Record<string, unknown>` -> concrete EIP-712 type |
| `encryptedInput?: unknown` | 1 (line 126) | `RelayerEncryptedInput` |
| `tryParseFhevmError` return | 1 (line 129) | `FhevmContractError \| undefined` |
| `interface: unknown` in revertedWithCustomErrorArgs | 1 (line 119) | `ethers.Interface` |

**Impact:** Zero autocomplete, zero compile-time safety, zero refactoring safety for consumers.

### 1.3 No Coprocessor Cleanup (Parallel Test Safety)

**Location:** `src/internal/mock-coprocessor-context.ts:3`, `test/e2e/mock-fhevm-infrastructure.ts:239`

`setActiveMockCoprocessor(coprocessor)` writes to a module-level singleton. **No E2E test file has `afterEach` or `after` hooks.** Under `node --test` (which runs files in parallel by default), two test files will clobber each other's coprocessor state. This is the most likely root cause of the "Promise resolution is still pending" hangs.

**Fix:** Add `afterEach` cleanup in E2E test helpers, or use `--test-concurrency=1` as a workaround.

### 1.4 14 Dead Constants in `constants.ts`

**Location:** `src/internal/constants.ts`

Only 4 of 18 top-level constants are used in source code (`FHEVM_HANDLE_VERSION`, `FHEVM_SOLIDITY_PACKAGE.name/configFile/configContractName`). The remaining 14 (including `PRIVATE_KEY_KMS_SIGNER`, `PRIVATE_KEY_COPROCESSOR_SIGNER`, `DECRYPTION_ADDRESS`, `KMS_THRESHOLD`, etc.) are dead code carried over from v2. They are only referenced by `constants.test.ts` which tests values that nothing consumes.

**Fix:** Remove unused constants and their tests.

---

## Priority 2 -- High

### 2.1 `HardhatFhevmError` and Task Names Not Exported

**Location:** `src/index.ts` (only exports the plugin default + types from `types.ts`)

Consumers cannot:
- Catch plugin-specific errors by type (no access to `HardhatFhevmError`)
- Programmatically invoke tasks (no access to `SCOPE_FHEVM_TASK_*` constants)

**Fix:** Add `export { HardhatFhevmError } from "./error.js"` and `export * from "./task-names.js"` to `src/index.ts`.

### 2.2 `handleEvmRevert` Exposed on Public Interface

**Location:** `src/types.ts:133`

This method is called exclusively by the network hook handler (`network.ts:674`). Consumers should never call it directly. Exposing it invites misuse and clutters the API surface.

**Fix:** Remove from `HardhatFhevmRuntimeEnvironment`. Access it through the internal `FhevmEnvironmentLike` interface instead.

### 2.3 Exception-Based Control Flow in `getFhevmApiOrUndefined`

**Location:** `src/internal/hook-handlers/network.ts:711-729`

This function catches `HardhatError.ASSERTION_ERROR` to return `undefined` on every JSON-RPC request. This is expensive exception-based control flow for an expected code path.

```typescript
// Current: try/catch on every RPC call
try { fhevmContext.get() } catch (e) { return undefined; }

// Better: direct check
if (fhevmContext.fhevmEnv === undefined) return undefined;
```

**Called 5 times** per request chain (lines 273, 332, 486, 626, 736).

### 2.4 `isRecord` Duplicated 4 Times

**Location:**
| Copy | File | Line |
|------|------|------|
| 1 | `src/internal/FhevmEnvironment.ts` | 89 |
| 2 | `src/internal/hook-handlers/network.ts` | 895 |
| 3 | `test/internal/FhevmEnvironment.test.ts` | 30 |
| 4 | `test/e2e/type-guards.ts` | 4 |

All four are functionally identical. Should be a shared `src/internal/type-guards.ts`.

However, I don't think we even need type guards in the first place: it's an anti-pattern. Had we had proper strong typing first, we wouldn't need type guards here.

### 2.5 Integer-Parsing Logic Duplicated 3 Times

| Function | File | Behavior |
|----------|------|----------|
| `parseNonNegativeSafeInteger` | `network.ts:561` | Throws on failure |
| `parseBlockNumber` | `network.ts:770` | Returns undefined on failure |
| `parseChainId` | `FhevmEnvironment.ts:448` | Throws on failure |

All share ~80% identical logic (typeof checks for number/bigint/string). Could be a single `parseNonNegativeSafeIntegerOrUndefined` + throwing wrappers. Even better would be to not HAVE to run these checks if we know the shape of the objects being passed in — explore whether this is possible.

### 2.6 `userDecrypt` Takes 8 Positional Parameters

**Location:** `src/types.ts:161-170`

```typescript
userDecrypt(handles, privateKey, publicKey, signature,
  contractAddresses, userAddress, startTimestamp, durationDays)
```

This is a code smell. A single strongly typed options object would be clearer and extensible.

### 2.7 No Test Timeouts Configured

No `timeout` option anywhere in 31 test files. Combined with the infinite-loop compile lock, a hung test blocks forever with no diagnostic output.

**Fix:** Add `{ timeout: 30_000 }` to E2E `it()` calls and `{ timeout: 5_000 }` to unit tests.

---

## Priority 3 -- Medium

### 3.1 Module-Level Mutable State (3 Singletons)

| Variable | Location | Set by | Cleared by |
|----------|----------|--------|------------|
| `latestProvider` | `provider-context.ts:3` | `network.ts` on `newConnection`/`onRequest` | `network.ts` on `closeConnection` |
| `activeMockCoprocessor` | `mock-coprocessor-context.ts:3` | Test code via `testing.ts` | **Never (manual only)** |
| `fhevmContext.fhevmEnv` | `hre.ts:37` | HRE `created` hook | **Never** |

All create a single-tenant assumption. Fine for serial test execution, will silently corrupt under parallel runners or multiple HRE instances.

### 3.2 `FhevmEnvironment` Constructor: 340-Line Object Literal

**Location:** `src/internal/FhevmEnvironment.ts:657-999`

9 of ~20 methods in the `externalFhevmApi` object literal need no closure over `hardhatRuntimeEnvironment` (e.g., `initializeCLIApi`, `parseCoprocessorEvents`, `createEIP712`, `generateKeypair`). These could be extracted as standalone functions or static properties, reducing the constructor from ~340 to ~200 lines.

### 3.3 `loadCoprocessorConfigOrUndefined` Duplicates `withProviderConnection`

**Location:** `src/internal/FhevmEnvironment.ts:181` vs `157`

Both independently implement the same provider-acquisition pattern (check global -> fallback to fresh connection -> use -> close). `loadCoprocessorConfigOrUndefined` could simply call `withProviderConnection(hre, callback)`.

### 3.4 Redundant Runtime Validation of Own Typed Data

**Location:** `network.ts:481-497` (`getRelayerMetadataMethodOrUndefined`), `network.ts:731-748` (`getHandleEvmRevertMethodOrUndefined`)

Both functions `isRecord`-check and `typeof method !== "function"` check on a `HardhatFhevmRuntimeEnvironment` value -- an interface that guarantees these methods exist. This is validating trusted internal data unnecessarily.

### 3.5 Decrypt Method Redundancy

8 decrypt methods on the public interface with two incompatible paradigms:
- **Generic (relayer-level):** `userDecrypt(handles, privateKey, publicKey, signature, ...)` -- 8 params
- **Type-specific:** `userDecryptEbool(handle, contract, user, options?)` -- 4 params

The typed variants (`userDecryptEbool/Euint/Eaddress`) share a near-identical internal pipeline that could be consolidated into a single `decryptSingleHandle` helper, saving ~30 lines.

### 3.6 `BufferedEncryptedInputBuilder` Allows Re-encrypt

**Location:** `src/internal/FhevmEnvironment.ts:750-819`

No guard against calling `encrypt()` multiple times or adding operations after `encrypt()`. The operations array is never frozen or cleared.

### 3.7 Error Message Mutation

**Location:** `src/internal/hook-handlers/network.ts:618-644`

`mutateEthSendTransactionErrorMessage` modifies `error.message` in-place on thrown errors. This permanently alters the original error, which can confuse downstream error handlers that captured the message before mutation.

### 3.8 `serializeAsHex` Accepts `unknown` But Only Receives `FhevmScalar`

**Location:** `network.ts:903`

The function parameter type is `unknown` but is only ever called with `FhevmScalar` (= `bigint | boolean | string`). Narrowing the parameter would eliminate several unnecessary runtime checks.

### 3.9 Heavy Per-Test E2E Setup

Each of the ~72 operator test cases performs:
- Full HRE creation
- Solidity compilation (serialized via lock)
- Network connection
- 4x `hardhat_setCode` + contract deployment
- `setActiveMockCoprocessor` (global mutation, no cleanup)

This is the largest contributor to test suite runtime.

### 3.10 `operator-scenarios.ts` Function Explosion

896 lines, 15 exported functions = 5 categories x 3 widths. All are trivial wrappers around generic `*ForType` functions with a type config parameter. A single generic export per category (passing the type config) would eliminate 12 of 15 exports.

Similarly, `operator-test-definition.ts` has 12 trivial wrapper exports (4 categories x 3 widths).

### 3.11 Missing Test for `src/testing.ts`

`src/testing.ts` is a new file (untracked in git) exporting `setActiveMockCoprocessor` and `getActiveMockCoprocessor`. The `package.json` already declares `"./testing"` in its exports map, making it a public API surface with no corresponding test.

---

## Priority 4 -- Low

### 4.1 3 `as` Casts (string -> `` `0x${string}` ``)

`FhevmEnvironment.ts` lines 282, 319, 540. All cast ethers `getAddress()` return values. Defensible since ethers guarantees the `0x` prefix, but TypeScript can't verify it.

### 4.2 No JSDoc `@param`/`@returns`/`@throws` Tags

Every method on `HardhatFhevmRuntimeEnvironment` has a one-line JSDoc summary but zero `@param`, `@returns`, `@throws`, or `@example` tags. The v2 plugin has detailed parameter docs. `HardhatFhevmEncryptedInput` methods have no JSDoc at all.

### 4.3 `_context: HookContext` Unused Parameter

`getFhevmApiOrUndefined` (`network.ts:712`) accepts `_context` but never uses it.

### 4.4 `config.ts` Is a Complete Pass-Through

`src/internal/hook-handlers/config.ts` forwards all three config hooks (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`) directly to `next()` with no validation. Not a bug, but adds zero value.

### 4.5 `ZERO_HASH` Declared in Two Files

Both `network.ts:30` and `FhevmEnvironment.ts:37` independently declare `ZERO_HASH`. Minor duplication.

### 4.6 `compileQueue` Redundancy

`test/e2e/hre-bootstrap.ts:11` maintains a `compileQueue` Promise chain for in-process serialization. Since `node --test` runs files in child processes, the in-memory queue is process-local and redundant with the `mkdir` filesystem lock.

### 4.7 Operator Test Type Duplication

`EboolOperatorScenario`, `UnaryEuint*OperatorScenario`, and `SelectEuint*OperatorScenario` types are declared identically 3 times (once per width test file). Could be shared generic types.

---

## Assessment: `testing.ts` API Surface

**Current exports:** `setActiveMockCoprocessor`, `getActiveMockCoprocessor` (2 functions)

**Missing for test authors:**
- No `createTestFhevmEnvironment()` helper
- No snapshot/restore utilities
- No mock coprocessor deployment helper (tests must manually import from `@fhevm/mock-utils`)
- No `afterEach` integration for cleanup
- No re-export of `MockCoprocessor` type (forces consumers to depend on `@fhevm/mock-utils` directly)

---

## Assessment: Bun Migration

**Recommendation: Do not switch.**

| Factor | Assessment |
|--------|-----------|
| Hardhat v3 compatibility | **Hard blocker** -- Hardhat team explicitly won't accommodate Bun (issue #4383) |
| TypeScript | Node v24 runs `.ts` natively (strip-types enabled by default) -- no advantage |
| Performance | Test time is I/O-bound (Solidity compile, blockchain tx) -- Bun can't accelerate this |
| Migration cost | 31 test files need rewriting (`node:test` -> `bun:test`, `node:assert` -> `expect`) |
| Node-specific APIs | `node:test`, `node:assert/strict`, `node:fs/promises`, `node:timers/promises`, `node:url` all used |

---

## Data Flow Summary

```
Plugin Load:
  index.ts -> type-extensions.ts (HRE augmentation)
           -> hook-handlers (config, hre, network)
           -> fhevmTasks (7 declarative tasks)

HRE Initialization:
  hre.ts:created hook
    -> dynamic import("../FhevmEnvironment.js")
    -> validate module shape (isFhevmEnvironmentModule)
    -> new FhevmEnvironment(hre)
    -> fhevmContext.fhevmEnv = instance  (module singleton)
    -> hre.fhevm = externalFhevmApi       (injected into HRE)

Provider Flow:
  network.ts:newConnection -> setLatestProvider()  (module singleton)
  network.ts:onRequest     -> syncLatestProvider()
  FhevmEnvironment methods -> getLatestProvider()  (fast path)
                           -> hre.network.connect() (fallback, creates temp connection)
  network.ts:closeConnection -> clearLatestProvider()

Mock Coprocessor Flow:
  test code -> setActiveMockCoprocessor(mock)    (module singleton, NO cleanup)
  FhevmEnvironment.decrypt* -> getActiveMockCoprocessor()
  network.ts RPC intercept  -> getActiveMockCoprocessor()
```

**Circular dependency risk: LOW.** The module graph is acyclic. The dynamic import in `hre.ts` breaks the only potential cycle.

---

## Strengths

1. **Zero `as` casts in production code** (only 3 safe `string -> 0x${string}` casts)
2. **Strict TypeScript config** (strict, exactOptionalPropertyTypes, noUncheckedIndexedAccess, verbatimModuleSyntax)
3. **Clean plugin entry point** (21 lines, lazy hook handler imports)
4. **Task actions are thin CLI-to-API bridges** with consistent `HardhatFhevmError` handling
5. **Strong test harness** (single `as unknown as` cast location, override-friendly mocks)
6. **Acyclic module graph** with deliberate dynamic import to break potential cycles
7. **Good E2E lifecycle** (`withE2EFixtureNetworkConnection` with try/finally cleanup for connections)
8. **Comprehensive test coverage** (31 test files, every source module except `testing.ts` has a test)
