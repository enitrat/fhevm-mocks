# Foundry Support for FHEVM Testing — Product Requirements Document

## Executive Summary

This document captures the findings from our investigation into enabling Foundry-based testing for contracts built with the FHEVM Solidity library. The goal is to ship a **Foundry-native testing library** that gives developers the same mock FHE testing experience they currently get with the Hardhat plugin — but leveraging Foundry's strengths rather than fighting its architecture.

**Key insight:** The FHEVM library uses standard contract calls (not precompiles), making it fully compatible with pure Solidity mocks. No FFI, no RPC interception, no external processes needed for the vast majority of test scenarios.

---

## 1. FHEVM Solidity Library Architecture

### 1.1 How FHE Operations Work

The FHEVM library (`@fhevm/solidity`) provides a `FHE` library that developers use in their contracts:

```solidity
import { FHE, euint64 } from "@fhevm/solidity";

contract EncryptedERC20 {
    mapping(address => euint64) internal balances;

    function transfer(address to, euint64 amount) public {
        euint64 newSenderBal = FHE.sub(balances[msg.sender], amount);
        euint64 newReceiverBal = FHE.add(balances[to], amount);
        balances[msg.sender] = newSenderBal;
        balances[to] = newReceiverBal;
        FHE.allowThis(newSenderBal);
        FHE.allowThis(newReceiverBal);
    }
}
```

### 1.2 Call Chain

```
User Contract: FHE.add(a, b)
    ↓
FHE.sol: Unwraps euint types to bytes32 handles
    ↓
Impl.sol: Reads CoprocessorConfig from EIP-1967 storage slot
    ↓
IFHEVMExecutor(coprocessorAddress).fheAdd(handleA, handleB, scalarByte)
    ↓
External contract call → returns bytes32 handle for result
```

All FHE operations are **regular Solidity external calls** to contracts at configured addresses. There are no precompile calls, no assembly tricks, no special EVM opcodes.

### 1.3 Three External Contracts

The library depends on three external contracts, resolved from a config stored in an EIP-1967-style storage slot:

| Contract | Interface | Role |
|----------|-----------|------|
| **Coprocessor** | `IFHEVMExecutor` | Executes all FHE operations (28 functions) |
| **ACL** | `IACL` | Manages permissions on encrypted handles |
| **KMSVerifier** | `IKMSVerifier` | Verifies decryption signatures from KMS |

#### IFHEVMExecutor — 28 Operations

| Category | Functions |
|----------|-----------|
| Arithmetic | `fheAdd`, `fheSub`, `fheMul`, `fheDiv`, `fheRem` |
| Bitwise | `fheBitAnd`, `fheBitOr`, `fheBitXor`, `fheShl`, `fheShr`, `fheRotl`, `fheRotr` |
| Comparison | `fheEq`, `fheNe`, `fheGt`, `fheGe`, `fheLt`, `fheLe`, `fheMin`, `fheMax` |
| Unary | `fheNeg`, `fheNot` |
| Special | `fheIfThenElse`, `fheRand`, `fheRandBounded`, `cast`, `trivialEncrypt`, `verifyInput` |

All functions take/return `bytes32` handles. An optional `bytes1 scalarByte` indicates whether the second operand is a plaintext scalar (not an encrypted handle).

#### IACL — 13 Functions

| Function | Purpose |
|----------|---------|
| `allowTransient(bytes32, address)` | Grant per-transaction permission |
| `allow(bytes32, address)` | Grant persistent permission |
| `isAllowed(bytes32, address) → bool` | Check permission |
| `allowForDecryption(bytes32[])` | Mark handles as publicly decryptable |
| `delegateForUserDecryption(...)` | Delegate decryption rights |
| `multicall(bytes[])` | Batch operations |

#### IKMSVerifier — 3 Functions

| Function | Purpose |
|----------|---------|
| `verifyDecryptionEIP712KMSSignatures(...)` | Verify KMS decryption proofs |
| `getThreshold() → uint256` | Threshold for multi-sig verification |
| `getKmsSigners() → address[]` | List of authorized KMS signers |

### 1.4 Encrypted Type System

All encrypted types are `bytes32` wrappers:

```solidity
type ebool is bytes32;
type euint8 is bytes32;
type euint16 is bytes32;
type euint32 is bytes32;
type euint64 is bytes32;
type euint128 is bytes32;
type euint256 is bytes32;
type eaddress is bytes32;
type ebytes64 is bytes32;
type ebytes128 is bytes32;
type ebytes256 is bytes32;
```

Handles are **references** to encrypted data, not ciphertexts themselves.

### 1.5 Configuration

Contracts inherit from `ZamaConfig` which writes the three contract addresses into an EIP-1967 storage slot during construction:

```solidity
bytes32 private constant CoprocessorConfigLocation =
    0x9e7b61f58c47dc699ac88507c4f5bb9f121c03808c5676a8078fe583e4649700;

struct CoprocessorConfig {
    address ACLAddress;
    address CoprocessorAddress;
    address KMSVerifierAddress;
}
```

Addresses differ per network. For Hardhat (chainId 31337):
- ACL: `0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D`
- Coprocessor: `0xe3a9105a3a932253A70F126eb1E3b589C643dD24`
- KMSVerifier: `0x901F8942346f7AB3a01F6D7613119Bca447Bb030`

We should strive to make those address match the chainId used while running the Foundry tests; if any is applicable. This is something that needs to be looked into at implementation time and done right.

### 1.6 Input Verification Workflow

When users submit encrypted data to a contract:

```solidity
function deposit(externalEuint64 encryptedAmount, bytes calldata inputProof) {
    euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
    // Calls: Coprocessor.verifyInput(handle, msg.sender, inputProof, type)
    // Then:  ACL.allowTransient(handle, msg.sender)
}
```

### 1.7 Decryption Workflow

**Public decryption (on-chain callback):**
1. Contract calls `FHE.makePubliclyDecryptable(handle)` → marks in ACL
2. Off-chain: KMS signers detect the request, decrypt, produce signatures
3. Callback: `FHE.checkSignatures(handles[], cleartexts, proof)` → verifies KMS signatures
4. Contract uses plaintext result

**User decryption (off-chain read):**
- Requires persistent ACL permission for `(user, contract)` pair
- Uses EIP-712 signatures for authorization
- Supports delegation with expiration

---

## 2. How Foundry Works (Relevant to This Problem)

### 2.1 Architecture

Foundry is a Rust-based EVM development toolkit. Unlike Hardhat (JavaScript tests calling into an EVM), Foundry tests are **Solidity contracts that run inside the EVM**. This eliminates the need for cross-language bridges.

### 2.2 No Plugin System

Foundry has no plugin system comparable to Hardhat's. The original proposal (GitHub Issue #706) was closed as "not planned." Proposed alternatives (WASM extensions #6509, Rust plugins #7760) remain unimplemented.

**This doesn't matter for our use case** — the FHEVM library's contract-based architecture means we don't need to hook into Foundry's internals.

### 2.3 Relevant Foundry Features

| Feature | What It Does | Relevance |
|---------|-------------|-----------|
| `vm.etch(addr, code)` | Replace bytecode at any address | Deploy mocks at expected contract addresses |
| `vm.store(addr, slot, val)` | Write to any storage slot | Initialize mock state or config slots |
| `vm.load(addr, slot)` | Read any storage slot | Inspect mock state in assertions |
| `vm.prank(addr)` | Spoof `msg.sender` for next call | Test ACL permissions from different users |
| `vm.mockCall(addr, data, retdata)` | Mock specific call responses | Lightweight alternative for simple mocks |
| `vm.sign(pk, digest)` | Produce ECDSA signatures | Mock KMS signatures for decryption tests |
| `vm.ffi(args)` | Call external processes | Escape hatch for real WASM crypto (rare) |
| `forge-std/Test.sol` | Base test contract with cheatcodes | Foundation for our test library |
| Fuzz testing | Automatic property-based testing | Test FHE operations across input ranges |
| Invariant testing | Stateful property testing | Verify encrypted state invariants |

### 2.4 What Foundry Cannot Do

| Hardhat Capability | Foundry Equivalent | Impact |
|---|---|---|
| JSON-RPC interception | Not possible | **Not needed** — mocks are contracts, not RPC middleware |
| HRE injection (`hre.fhevm`) | Not possible | **Replaced by** base test contract (`FhevmTest`) |
| npm plugin ecosystem | Not available | **Replaced by** forge library installable via `forge install` |
| JavaScript test logic | Not available | Tests written in Solidity (generally better for EVM testing) |
| CLI tasks (`hardhat fhevm:*`) | Forge scripts | Equivalent functionality via `forge script` |

---

## 3. Solution: Pure Solidity Mock Library for Foundry

### 3.1 Why This Works

The FHEVM library calls external contracts through well-defined Solidity interfaces. We implement those interfaces with mock contracts that:
- Store plaintext values behind `bytes32` handles
- Execute FHE operations as cleartext arithmetic
- Track ACL permissions in mappings
- Accept any input proofs (skip cryptographic verification)

**VERIFIED:** The Hardhat mock's `verifyInput` (`CoprocessorEventsHandler.ts:558-594`) does NOT verify
cryptographic proofs on-chain. It only checks that the handle was previously registered in the mock DB
(via the `encrypt()` → relayer flow). Real EIP-712 signature verification happens client-side in
TypeScript (`MockRelayerEncryptedInput.ts:302-309`), not in the on-chain event handler.
For Foundry: the mock `verifyInput` should check that the handle was previously registered via
a test helper (e.g. `encryptUint64()`), and skip all proof parsing. The `inputProof` bytes parameter
is effectively ignored — same as Hardhat.

**Contracts under test require zero modifications.** They call `FHE.add(a, b)` which calls the coprocessor, which is our mock — transparently.

### 3.2 Architecture

```
┌─────────────────────────────────────────────┐
│              User's Test Contract            │
│  contract MyTest is FhevmTest { ... }       │
│  Uses: encrypt(), decrypt(), vm helpers     │
└──────────────────────┬──────────────────────┘
                       │ inherits
┌──────────────────────▼──────────────────────┐
│           FhevmTest (Base Contract)         │
│  - setUp(): deploys 3 mock contracts        │
│  - encrypt(value, type): create handle      │
│  - decrypt(handle): retrieve plaintext      │
│  - assertDecryptedEq(handle, expected)      │
└──────────────────────┬──────────────────────┘
                       │ deploys + configures
         ┌─────────────┼─────────────┐
         ▼             ▼             ▼
┌──────────────┐ ┌──────────┐ ┌──────────────┐
│ MockExecutor │ │ MockACL  │ │ MockKMS      │
│ 28 FHE ops   │ │ perms    │ │ accepts all  │
│ as cleartext │ │ tracking │ │ signatures   │
│ arithmetic   │ │          │ │              │
└──────────────┘ └──────────┘ └──────────────┘
```

### 3.3 MockFHEVMExecutor

Core contract implementing `IFHEVMExecutor`. All operations follow this pattern:

```solidity
contract MockFHEVMExecutor is IFHEVMExecutor {
    mapping(bytes32 => uint256) public plaintexts;
    uint256 private _handleCounter;

    function fheAdd(bytes32 lhs, bytes32 rhs, bytes1 scalarByte)
        external returns (bytes32)
    {
        uint256 a = plaintexts[lhs];
        uint256 b = (scalarByte != 0x00) ? uint256(rhs) : plaintexts[rhs];
        uint256 result = a + b;

        bytes32 handle = _nextHandle();
        plaintexts[handle] = result;
        return handle;
    }

    function trivialEncrypt(bytes32 value, bytes1 toType)
        external returns (bytes32)
    {
        bytes32 handle = _nextHandle();
        plaintexts[handle] = uint256(value);
        return handle;
    }

    function _nextHandle() private returns (bytes32) {
        return keccak256(abi.encode(address(this), _handleCounter++));
    }

    // ... 26 more operations following the same pattern
}
```

**Type-width clamping:** Operations should clamp results to the appropriate bit width (e.g., `result % 2**8` for `euint8` operations). The type information is encoded in the handle or passed as a parameter — needs verification during implementation.

### 3.4 MockACL

```solidity
contract MockACL is IACL {
    // Persistent permissions
    mapping(bytes32 => mapping(address => bool)) private _allowed;
    // Transient permissions (cleared per-transaction in production;
    // for testing, we keep them persistent)
    mapping(bytes32 => mapping(address => bool)) private _transientAllowed;
    // Handles marked for public decryption
    mapping(bytes32 => bool) private _decryptable;

    function allow(bytes32 handle, address account) external {
        _allowed[handle][account] = true;
    }

    function allowTransient(bytes32 handle, address account) external {
        _transientAllowed[handle][account] = true;
    }

    function isAllowed(bytes32 handle, address account) external view returns (bool) {
        return _allowed[handle][account] || _transientAllowed[handle][account];
    }

    function allowForDecryption(bytes32[] calldata handles) external {
        for (uint i = 0; i < handles.length; i++) {
            _decryptable[handles[i]] = true;
        }
    }

    // ... remaining functions
}
```

### 3.5 MockKMSVerifier

For testing purposes, accepts all signature verifications:

```solidity
contract MockKMSVerifier is IKMSVerifier {
    function verifyDecryptionEIP712KMSSignatures(
        bytes32[] memory,
        bytes memory,
        bytes memory
    ) external pure returns (bool) {
        return true; // Accept all in test mode
    }

    function getThreshold() external pure returns (uint256) {
        return 1;
    }

    function getKmsSigners() external pure returns (address[] memory) {
        address[] memory signers = new address[](1);
        signers[0] = address(0xDEAD); // Dummy signer
        return signers;
    }
}
```

### 3.6 FhevmTest Base Contract

The developer-facing API:

```solidity
import {Test} from "forge-std/Test.sol";

abstract contract FhevmTest is Test {
    MockFHEVMExecutor internal _mockExecutor;
    MockACL internal _mockACL;
    MockKMSVerifier internal _mockKMS;

    // Known addresses for chainId 31337
    // TODO: do we need this to be configurable? How does it work in Foundry system?
    address constant EXECUTOR_ADDR = 0xe3a9105a3a932253A70F126eb1E3b589C643dD24;
    address constant ACL_ADDR = 0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D;
    address constant KMS_ADDR = 0x901F8942346f7AB3a01F6D7613119Bca447Bb030;

    function setUp() public virtual {
        _mockExecutor = new MockFHEVMExecutor();
        _mockACL = new MockACL();
        _mockKMS = new MockKMSVerifier();

        vm.etch(EXECUTOR_ADDR, address(_mockExecutor).code);
        vm.etch(ACL_ADDR, address(_mockACL).code);
        vm.etch(KMS_ADDR, address(_mockKMS).code);

        // Copy storage state to etched addresses if needed
    }

    /// @dev Create an encrypted handle from a plaintext value
    function encryptUint64(uint64 value) internal returns (euint64) {
        // Call trivialEncrypt on the mock executor
    }

    /// @dev Retrieve the plaintext behind an encrypted handle
    function decryptUint64(euint64 handle) internal view returns (uint64) {
        return uint64(_mockExecutor.plaintexts(euint64.unwrap(handle)));
    }

    /// @dev Assert that an encrypted handle contains the expected plaintext
    function assertDecryptedEq(euint64 handle, uint64 expected) internal view {
        assertEq(decryptUint64(handle), expected);
    }
}
```

### 3.7 User Experience

```solidity
import {FhevmTest} from "@fhevm/foundry/FhevmTest.sol";
import {FHE, euint64} from "@fhevm/solidity/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";

contract EncryptedERC20Test is FhevmTest {
    EncryptedERC20 token;

    function setUp() public override {
        super.setUp(); // Deploys mock FHE infrastructure
        token = new EncryptedERC20();
    }

    function testTransfer() public {
        euint64 amount = encryptUint64(1000);

        vm.prank(alice);
        token.transfer(bob, amount);

        assertDecryptedEq(token.balanceOf(bob), 1000);
    }

    function testFuzz_AdditionCommutative(uint64 a, uint64 b) public {
        euint64 encA = encryptUint64(a);
        euint64 encB = encryptUint64(b);

        euint64 result1 = FHE.add(encA, encB);
        euint64 result2 = FHE.add(encB, encA);

        assertDecryptedEq(result1, decryptUint64(result2));
    }
}
```

Installation:
```bash
forge install zama-ai/fhevm-foundry
```

---

## 4. What Requires FFI (The Remaining ~1%)

For the vast majority of tests, pure Solidity mocks are sufficient. FFI is only needed for:

| Use Case | Why FFI | How Often |
|----------|---------|-----------|
| Real key pair generation | Uses `node-tkms` WASM module (`TKMSPkeKeypair.generate()`) | Rare — only for relayer integration tests |
| Real input proof verification | Uses `node-tfhe` WASM for cryptographic proof validation | Rare — only if testing proof format compliance |
| Real EIP-712 signature verification against relayer SDK | Requires specific SDK signing logic | Rare — mock KMS accepts all signatures |

**Recommendation:** Ship the FFI bridge as a separate optional module for integration testing. The core library should be zero-dependency pure Solidity.

CRITICAL: ALWAYS DOCUMENT TRADEOFFS OR "MOCKS" MADE THAT DO NOT MATCH THE PRODUCTION SYSTEM BEHAVIOR.
---

## 5. Comparison with Existing Hardhat Plugin

### 5.1 What the Hardhat Plugin Does

The current plugin (`@fhevm/hardhat-plugin-v3`) provides:

| Feature | Implementation |
|---------|---------------|
| `hre.fhevm` API | Injected into Hardhat Runtime Environment via `hre.created` hook |
| JSON-RPC interception | `network.onRequest` hook intercepts 6 RPC methods |
| Encrypted input builder | Fluent API: `input.add8(42).add16(100).encrypt()` |
| User/public decrypt | RPC calls to `relayer_v1_userDecrypt` / `relayer_v1_publicDecrypt` |
| Gas estimation for FHE ops | Intercepts `eth_estimateGas` and adjusts for FHE overhead |
| Input proof persistence | SQLite database mapping `(user, contract) → proof` |
| Coprocessor init validation | Reads contract storage to verify config |
| CLI tasks | 7 CLI commands (`fhevm:setup`, `fhevm:user-decrypt`, etc.) |
| Mock FHE runtime | Delegates to `@fhevm/mock-utils` (BigInt arithmetic on cleartext) |

### 5.2 Why the Hardhat Architecture Exists

Hardhat tests run in JavaScript, but contracts run in the EVM. The plugin bridges this gap by:
1. Intercepting RPC calls between JS tests and the EVM
2. Injecting mock behavior at the RPC layer
3. Managing state in JavaScript (Maps, SQLite) alongside EVM state

### 5.3 Why Foundry Doesn't Need This

Foundry tests run **inside the EVM**. The gap that the Hardhat plugin bridges doesn't exist:

| Hardhat Plugin Feature | Foundry Equivalent | Needed? |
|---|---|---|
| RPC interception | Mock contracts at expected addresses | **No** — contracts call mocks directly |
| `hre.fhevm` runtime | `FhevmTest` base contract | **Simpler** — Solidity inheritance |
| JavaScript mock coprocessor | `MockFHEVMExecutor` Solidity contract | **Simpler** — same language, same runtime |
| SQLite proof persistence | EVM storage (mappings) | **Simpler** — no external database |
| Gas estimation hooks | `vm.pauseGasMetering()` or native tracking | **Built-in** to Foundry |
| CLI tasks | Forge scripts | **Equivalent** |
| Event processing for state updates | Direct mock contract calls | **Not needed** — mock stores state directly |

### 5.4 What We Gain with Foundry

- **Fuzz testing** — automatically test FHE operations across random inputs
- **Invariant testing** — verify encrypted state properties hold under arbitrary sequences
- **Full EVM trace** — `forge test -vvvv` shows every call through the mock
- **Gas snapshots** — built-in gas reporting per test
- **No process spawn overhead** — everything runs in a single EVM execution
- **Parallel test execution** — no singleton state issues (each test gets fresh EVM)

---

## 6. Implementation Roadmap

### Phase 1: Core Mock Library (MVP)

**Deliverables:**
- `MockFHEVMExecutor` implementing all 28 `IFHEVMExecutor` operations
- `MockACL` implementing all 13 `IACL` functions
- `MockKMSVerifier` implementing all 3 `IKMSVerifier` functions
- `FhevmTest` base contract with helper methods
- Type-safe encrypt/decrypt helpers for all `euint*` types

**Validation:**
- Port the `EncryptedERC20` example tests from Hardhat to Foundry
- Verify contracts using `FHE.*` work unchanged against mocks
- Fuzz test all 28 FHE operations for correctness

### Phase 2: Developer Experience

**Deliverables:**
- Forge scripts for common workflows (deploy, setup, decrypt CLI)
- Foundry-native assertions (`assertDecryptedEq`, `assertEncrypted`)
- Input builder helpers mirroring the Hardhat fluent API
- Gas reporting integration for FHE operation costs
- Example test suite demonstrating all patterns

### Phase 3: Advanced Testing (Optional)

**Deliverables:**
- FFI bridge module for real WASM crypto (key generation, proof verification)
- Invariant test helpers for encrypted state properties
- Fork testing support (mock coprocessor on mainnet forks)
- CI/CD integration guide

---

## 7. Open Questions

| Question | Impact | Status |
|----------|--------|--------|
| How is type width (euint8 vs euint64) encoded in handles or function params? | Needed for correct clamping in mock operations | Needs verification |
| Does `vm.etch` copy storage, or only bytecode? | Affects mock initialization strategy | Known: bytecode only — storage needs separate handling |
| Can `ZamaConfig` addresses be overridden for Foundry test chainId? | Determines if we need new addresses or reuse chainId 31337 set | Needs verification |
| How does `fheRand` / `fheRandBounded` work in production? | Affects mock randomness strategy | Needs verification |
| What handle encoding scheme does the production coprocessor use? | Mocks need compatible handle format if contracts inspect handles | Needs verification |
| Transient storage (EIP-1153) usage in ACL `allowTransient`? | Affects whether mocks can use `mapping` or need `TSTORE/TLOAD` | Needs verification |

---

## 8. References

### FHEVM Library
- Source: `/Users/msaug/zama/fhevm/library-solidity`
- Interfaces: `IFHEVMExecutor`, `IACL`, `IKMSVerifier`
- Config: `ZamaConfig.sol` per-network address configuration

### Hardhat Plugin
- Source: `/Users/msaug/zama/fhevm-mocks/packages/hardhat-plugin-v3`
- Core: `FhevmEnvironment.ts` (997 lines), `network.ts` (870 lines)
- Mock runtime: `@fhevm/mock-utils` (3,662 lines TypeScript + WASM)

### Foundry
- [Cheatcodes Reference](https://getfoundry.sh/reference/cheatcodes/overview)
- [vm.etch](https://getfoundry.sh/cheatcodes/etch) — bytecode replacement
- [Forge Standard Library](https://getfoundry.sh/forge/tests/forge-std/)
- [Foundry v1.4.0](https://github.com/foundry-rs/foundry/releases/tag/v1.4.0) — `foundry-evm-networks` custom precompiles
- [Plugin system #706](https://github.com/foundry-rs/foundry/issues/706) — closed, not planned
- [WASM extensions #6509](https://github.com/foundry-rs/foundry/issues/6509) — proposed, not implemented
- [Rust plugins #7760](https://github.com/foundry-rs/foundry/issues/7760) — proposed, not implemented
