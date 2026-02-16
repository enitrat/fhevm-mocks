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
| `isAllowedForDecryption(bytes32) → bool` | Check if handle is publicly decryptable |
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

Foundry should reuse the chainId 31337 address set for compatibility.

### 1.6 Input Verification Workflow

When users submit encrypted data to a contract:

```solidity
function deposit(externalEuint64 encryptedAmount, bytes calldata inputProof) {
    euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
    // Calls: Coprocessor.verifyInput(handle, msg.sender, inputProof, type)
    // Then:  ACL.allowTransient(handle, msg.sender)
}
```

### 1.7 Decryption Workflows

The FHEVM library supports three distinct decryption patterns, each with different security models and use cases.

#### 1.7.1 Public Decryption (On-Chain Callback)

**Use case:** Make encrypted result publicly visible after computation completes.

**Flow:**
1. Contract calls `FHE.allowForDecryption(handle)` → marks handle in ACL as publicly decryptable
2. Off-chain: KMS signers detect the request, decrypt ciphertext, produce threshold signatures
3. Callback transaction: Contract calls `FHE.checkSignatures(handles[], cleartexts[], proof)`
4. KMSVerifier validates threshold signatures, contract proceeds with plaintext result

**Security:**
- Requires explicit `allowForDecryption` call (anyone can read after this)
- KMS threshold signatures prevent unauthorized decryption
- Public once decrypted — no access control on the plaintext

**Foundry mock behavior:**
- ✅ Enforces `isAllowedForDecryption()` check (matches Hardhat v2 production)
- ⚠️ Accepts all KMS signatures (simplified for testing)

#### 1.7.2 User Decryption (Off-Chain Read)

**Use case:** User reads their own encrypted data via RPC call.

**Flow:**
1. User generates EIP-712 signature proving ownership of their address
2. RPC call: `relayer_v1_userDecrypt(handle, contractAddress, userAddress, signature)`
3. Relayer validates ACL permission: `acl.isAllowed(handle, user)`
4. Relayer decrypts and returns plaintext to user

**Security:**
- Requires persistent ACL permission: `acl.allow(handle, user)` must have been called
- EIP-712 signature authenticates the user
- Only authorized users can decrypt

**Foundry mock behavior:**
- ✅ Enforces `acl.isAllowed(handle, user)` check (matches Hardhat v2 production)
- ⚠️ No EIP-712 signature validation in simple mode (test helper provides option)

#### 1.7.3 Reencryption (Delegated User Decryption)

**Use case:** User A grants User B temporary permission to decrypt A's data.

**Flow:**
1. User A creates delegation: EIP-712 signature authorizing User B for specific contracts
2. Delegation includes: `delegatee`, `contractAddresses[]` (max 10), `startTimestamp`, `durationDays`
3. User B calls decrypt with delegation signature
4. Relayer validates:
   - Delegation signature from User A
   - `block.timestamp <= startTimestamp + durationDays` (not expired)
   - Contract address is in allowed list
   - ACL permission exists for both User A and the contract
5. Relayer decrypts and returns plaintext to User B

**Security:**
- Time-bound validity (automatic expiration)
- Contract allowlist (User A controls which contracts User B can query)
- ACL enforcement (User A must still have permission on the handle)
- Delegation is revocable by changing ACL permissions

**Foundry mock behavior (Phase 1):**
- ✅ Full implementation with time-bound validation
- ✅ Contract allowlist enforcement (max 10)
- ✅ ACL permission checks for both delegator and contract
- ⚠️ Simplified EIP-712 signature (test helper option)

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
- Validate type compatibility and clamp to type widths
- Use real `InputVerifier.sol` with mock signer keys for input proof verification (matches Hardhat behavior)

> **IMPORTANT:** The Hardhat v2 test environment deploys the REAL `InputVerifier.sol` contract,
> initialized with mock coprocessor signer addresses. The on-chain `InputVerifier.verifyInput()`
> does FULL EIP-712 signature verification (ECDSA recovery + threshold check). Fake proofs with
> invalid signatures are rejected with `SignaturesVerificationFailed`.
>
> For Foundry: deploy the real `InputVerifier.sol` with known mock signer private keys. Use Foundry's
> `vm.sign(privateKey, digest)` in test helpers to produce valid EIP-712 signatures. No FFI needed —
> `vm.sign()` produces real ECDSA signatures natively.
>
> **This approach FIXES a gap in Hardhat v3 mock** where the TypeScript `CoprocessorEventsHandler.verifyInput()`
> (line 558-594) is only a secondary post-transaction check, not the primary verification. Foundry's
> on-chain InputVerifier provides stronger verification than the Hardhat mock.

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
│  - setUp(): deploys mock + real contracts   │
│  - encrypt(value, type): create handle      │
│  - decryptPublic(handle): ACL-checked       │
│  - decryptUser(handle, user): ACL-checked   │
│  - assertDecryptedEq(handle, expected)      │
└──────────────────────┬──────────────────────┘
                       │ deploys + configures
     ┌─────────┬───────┼───────┬──────────┐
     ▼         ▼       ▼       ▼          ▼
┌─────────┐ ┌─────┐ ┌──────────────┐ ┌─────────┐
│ Mock    │ │Mock │ │ REAL         │ │ Mock    │
│Executor │ │ACL  │ │InputVerifier │ │ KMS     │
│ 28 ops  │ │perms│ │ EIP-712 sig  │ │ accepts │
│+types   │ │+pub │ │ verification │ │ all     │
│+clamp   │ │decrypt│ │             │ │         │
└─────────┘ └─────┘ └──────────────┘ └─────────┘
```

### 3.3 MockFHEVMExecutor

Core contract implementing `IFHEVMExecutor` with **type tracking, validation, and clamping**.

```solidity
contract MockFHEVMExecutor is IFHEVMExecutor {
    mapping(bytes32 => uint256) public plaintexts;
    mapping(bytes32 => FheType) public handleTypes;
    uint256 private _handleCounter;

    enum FheType { Ebool, Euint8, Euint16, Euint32, Euint64, Euint128, Euint256 }

    // Arithmetic operation with type validation and clamping
    function fheAdd(bytes32 lhs, bytes32 rhs, bytes1 scalarByte)
        external returns (bytes32)
    {
        // Type validation
        FheType lhsType = handleTypes[lhs];
        if (scalarByte == 0x00) {
            require(handleTypes[rhs] == lhsType, "Type mismatch");
        }

        uint256 a = plaintexts[lhs];
        uint256 b = (scalarByte != 0x00) ? uint256(rhs) : plaintexts[rhs];
        uint256 result = a + b;

        // Clamp to type width (e.g., euint8 wraps at 256)
        uint256 max = _maxValueForType(lhsType);
        result = result % (max + 1);

        bytes32 handle = _nextHandle();
        plaintexts[handle] = result;
        handleTypes[handle] = lhsType;
        return handle;
    }

    function trivialEncrypt(bytes32 value, bytes1 toType)
        external returns (bytes32)
    {
        bytes32 handle = _nextHandle();
        uint256 max = _maxValueForType(FheType(uint8(toType)));
        plaintexts[handle] = uint256(value) % (max + 1);
        handleTypes[handle] = FheType(uint8(toType));
        return handle;
    }

    function fheRand(bytes1 toType) external returns (bytes32) {
        bytes32 handle = _nextHandle();
        // Deterministic randomness for testing (reproducible)
        uint256 randomValue = uint256(keccak256(abi.encode(handle, block.timestamp)));
        FheType fheType = FheType(uint8(toType));
        uint256 max = _maxValueForType(fheType);
        plaintexts[handle] = randomValue % (max + 1);
        handleTypes[handle] = fheType;
        return handle;
    }

    function fheRandBounded(uint256 upperBound, bytes1 toType)
        external returns (bytes32)
    {
        // Validate power-of-2 constraint (matches production behavior)
        require(_isPowerOfTwo(upperBound), "NotPowerOfTwo");

        bytes32 handle = _nextHandle();
        uint256 randomValue = uint256(keccak256(abi.encode(handle, block.timestamp)));
        plaintexts[handle] = randomValue % upperBound;
        handleTypes[handle] = FheType(uint8(toType));
        return handle;
    }

    function _isPowerOfTwo(uint256 x) private pure returns (bool) {
        return (x > 0) && ((x & (x - 1)) == 0);
    }

    function _maxValueForType(FheType fheType) private pure returns (uint256) {
        if (fheType == FheType.Ebool) return 1;
        if (fheType == FheType.Euint8) return type(uint8).max;
        if (fheType == FheType.Euint16) return type(uint16).max;
        if (fheType == FheType.Euint32) return type(uint32).max;
        if (fheType == FheType.Euint64) return type(uint64).max;
        if (fheType == FheType.Euint128) return type(uint128).max;
        return type(uint256).max;
    }

    function _nextHandle() private returns (bytes32) {
        return keccak256(abi.encode(address(this), _handleCounter++));
    }

    // ... remaining 26 operations following the same pattern with type validation
}
```

**Key features:**
- Type tracking via `handleTypes` mapping
- Type validation on binary operations (both operands must match)
- Clamping to type width (prevents overflow, matches production modular arithmetic)
- Power-of-2 validation for `fheRandBounded` (matches production constraint)

### 3.4 MockACL

```solidity
contract MockACL is IACL {
    // Persistent permissions
    mapping(bytes32 => mapping(address => bool)) private _allowed;
    // Transient permissions (cleared per-transaction in production;
    // for testing, we keep them persistent for simplicity)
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

    function isAllowedForDecryption(bytes32 handle) external view returns (bool) {
        return _decryptable[handle];
    }

    // ... remaining functions (multicall, delegateForUserDecryption, etc.)
}
```

**Critical addition:** `isAllowedForDecryption()` enforces public decrypt ACL check (matches Hardhat v2 production behavior, fixes gap in Hardhat v3 pre-Phase 7).

### 3.5 Real InputVerifier with Mock Signers

Instead of mocking the InputVerifier, we deploy the **real `InputVerifier.sol`** from `host-contracts/`
and initialize it with known mock signer keys. This gives us real EIP-712 signature verification
in tests — fake proofs are rejected, matching production behavior.

The test helper uses Foundry's `vm.sign()` to produce valid ECDSA signatures with the mock private key.
No FFI needed.

```solidity
// In FhevmTest setUp:
InputVerifier inputVerifier = new InputVerifier();
inputVerifier.initializeFromEmptyProxy(
    address(inputVerifier),    // verifyingContractSource
    uint64(block.chainid),     // chainIDSource
    _toArray(MOCK_SIGNER),     // initialSigners (known address from MOCK_SIGNER_PK)
    1                          // threshold = 1
);
// vm.etch at expected address
```

```solidity
// In encryptUint64() helper:
// 1. Build CiphertextVerification struct
// 2. Compute EIP-712 digest (same as InputVerifier._hashEIP712InputVerification)
// 3. (v, r, s) = vm.sign(MOCK_SIGNER_PK, digest)  ← real ECDSA, no FFI
// 4. Assemble inputProof = numHandles + numSigners + handles + signature + extraData
// 5. On-chain InputVerifier.verifyInput() will verify and accept ✅
```

> **IMPORTANT:** This approach provides **stronger verification than Hardhat v3 mock**, where the
> TypeScript `CoprocessorEventsHandler.verifyInput()` only validates client-side, not server-side.
> Foundry's on-chain verification catches invalid proofs that Hardhat v3 mock would silently accept.

### 3.6 MockKMSVerifier

For **decryption** verification, we use a simplified mock (KMS decryption is a separate flow
from input verification, and testing real KMS multi-sig adds complexity without proportional value):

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

### 3.7 FhevmTest Base Contract

The developer-facing API with **separate decrypt helpers for different security models**:

```solidity
import {Test} from "forge-std/Test.sol";
import {InputVerifier} from "@fhevm/host-contracts/InputVerifier.sol";

abstract contract FhevmTest is Test {
    MockFHEVMExecutor internal _mockExecutor;
    MockACL internal _mockACL;
    InputVerifier internal _inputVerifier;  // REAL contract
    MockKMSVerifier internal _mockKMS;

    // Mock signer — known private key for generating valid EIP-712 signatures
    uint256 constant MOCK_SIGNER_PK = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;
    address internal MOCK_SIGNER = vm.addr(MOCK_SIGNER_PK);

    // Known addresses for chainId 31337
    address constant EXECUTOR_ADDR = 0xe3a9105a3a932253A70F126eb1E3b589C643dD24;
    address constant ACL_ADDR = 0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D;
    address constant KMS_ADDR = 0x901F8942346f7AB3a01F6D7613119Bca447Bb030;
    address constant INPUT_VERIFIER_ADDR = /* from ZamaConfig */;

    function setUp() public virtual {
        // Deploy mock contracts
        _mockExecutor = new MockFHEVMExecutor();
        _mockACL = new MockACL();
        _mockKMS = new MockKMSVerifier();

        // Deploy REAL InputVerifier with mock signer
        _inputVerifier = new InputVerifier();
        _inputVerifier.initializeFromEmptyProxy(
            address(_inputVerifier),
            uint64(block.chainid),
            _toArray(MOCK_SIGNER),
            1 // threshold
        );

        // Place contracts at expected addresses
        // Note: This makes FHE.assertCoprocessorInitialized() pass automatically
        vm.etch(EXECUTOR_ADDR, address(_mockExecutor).code);
        vm.etch(ACL_ADDR, address(_mockACL).code);
        vm.etch(KMS_ADDR, address(_mockKMS).code);
        vm.etch(INPUT_VERIFIER_ADDR, address(_inputVerifier).code);
        // Note: vm.etch copies bytecode only — storage must be handled separately
    }

    /// @dev Create an encrypted handle + valid input proof from a plaintext value
    function encryptUint64(uint64 value) internal returns (euint64 handle, bytes memory inputProof) {
        // 1. Generate handle (matches production handle format)
        bytes32 h = _computeHandle(value, FheType.Uint64);

        // 2. Store plaintext in mock executor
        _mockExecutor.registerPlaintext(h, uint256(value));

        // 3. Build EIP-712 digest matching InputVerifier's expected format
        bytes32 digest = _computeInputVerificationDigest(h);

        // 4. Sign with mock signer key — produces real ECDSA signature
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(MOCK_SIGNER_PK, digest);
        bytes memory signature = abi.encodePacked(r, s, v);

        // 5. Assemble inputProof in the format InputVerifier.verifyInput() expects
        inputProof = _assembleInputProof(h, signature);

        return (euint64.wrap(h), inputProof);
    }

    // ========== DECRYPT HELPERS ==========

    /// @dev Public decrypt - requires allowForDecryption
    /// Matches Hardhat v2 production behavior
    function decryptPublic(euint64 handle) internal view returns (uint64) {
        bytes32 h = euint64.unwrap(handle);
        require(_mockACL.isAllowedForDecryption(h), "Not marked for public decryption");
        return uint64(_mockExecutor.plaintexts(h));
    }

    /// @dev User decrypt - requires ACL permission
    /// Matches Hardhat v2 production behavior
    function decryptUser(euint64 handle, address user) internal view returns (uint64) {
        bytes32 h = euint64.unwrap(handle);
        require(_mockACL.isAllowed(h, user), "User not allowed to decrypt");
        return uint64(_mockExecutor.plaintexts(h));
    }

    /// @dev Reencryption - delegated user decrypt with validation
    /// Full production-parity implementation (Phase 1)
    function userDecryptWithDelegation(
        euint64 handle,
        address delegator,
        address delegatee,
        address[] memory allowedContracts,
        uint256 startTimestamp,
        uint256 durationDays,
        bytes memory delegationSignature
    ) internal view returns (uint64) {
        // Validate delegation is not expired
        require(block.timestamp >= startTimestamp, "Delegation not yet valid");
        require(block.timestamp <= startTimestamp + (durationDays * 1 days), "Delegation expired");

        // Validate contract allowlist (max 10)
        require(allowedContracts.length <= 10, "Max 10 contracts in allowlist");
        bool contractAllowed = false;
        for (uint i = 0; i < allowedContracts.length; i++) {
            if (allowedContracts[i] == address(this)) {
                contractAllowed = true;
                break;
            }
        }
        require(contractAllowed, "Contract not in delegation allowlist");

        // Verify EIP-712 delegation signature from delegator
        // (Implementation details: compute delegation digest, recover signer, verify == delegator)
        _verifyDelegationSignature(delegator, delegatee, allowedContracts, startTimestamp, durationDays, delegationSignature);

        // Check ACL permissions for delegator
        bytes32 h = euint64.unwrap(handle);
        require(_mockACL.isAllowed(h, delegator), "Delegator not allowed to decrypt");

        return uint64(_mockExecutor.plaintexts(h));
    }

    /// @dev Simple test helper (no ACL validation)
    /// TRADEOFF: Skips security checks for quick tests
    /// Use decryptPublic/decryptUser/userDecryptWithDelegation for production-parity tests
    function decryptUint64(euint64 handle) internal view returns (uint64) {
        return uint64(_mockExecutor.plaintexts(euint64.unwrap(handle)));
    }

    // ========== ASSERTION HELPERS ==========

    /// @dev Assert that an encrypted handle contains the expected plaintext (no ACL check)
    function assertDecryptedEq(euint64 handle, uint64 expected) internal view {
        assertEq(decryptUint64(handle), expected);
    }

    /// @dev Assert that a publicly decryptable handle contains the expected plaintext (with ACL check)
    function assertPublicDecryptedEq(euint64 handle, uint64 expected) internal view {
        assertEq(decryptPublic(handle), expected);
    }
}
```

### 3.8 User Experience

```solidity
import {FhevmTest} from "@fhevm/foundry/FhevmTest.sol";
import {FHE, euint64} from "@fhevm/solidity/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";

contract EncryptedERC20Test is FhevmTest {
    EncryptedERC20 token;
    address alice = address(0x1);
    address bob = address(0x2);

    function setUp() public override {
        super.setUp(); // Deploys mock FHE infrastructure
        token = new EncryptedERC20();
    }

    function testTransfer() public {
        (euint64 amount, bytes memory inputProof) = encryptUint64(1000);

        vm.prank(alice);
        token.mint(amount, inputProof);

        vm.prank(alice);
        token.transfer(bob, amount);

        // Use ACL-checked decrypt (production-parity)
        vm.prank(bob);
        token.allowForDecryption(token.balanceOf(bob));
        assertPublicDecryptedEq(token.balanceOf(bob), 1000);
    }

    function testCannotDecryptUnauthorized() public {
        (euint64 amount, bytes memory inputProof) = encryptUint64(500);

        vm.prank(alice);
        token.mint(amount, inputProof);

        // Bob has no permission — should revert
        vm.expectRevert("User not allowed to decrypt");
        decryptUser(token.balanceOf(alice), bob);
    }

    function testFuzz_AdditionCommutative(uint64 a, uint64 b) public {
        (euint64 encA,) = encryptUint64(a);
        (euint64 encB,) = encryptUint64(b);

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

### 5.4 What We Match from Production vs What We Simplify

#### ✅ Production Parity (Stronger Testing Guarantees)

| Feature | Foundry Behavior | Production Behavior | Notes |
|---------|-----------------|---------------------|-------|
| **ACL Enforcement (Public Decrypt)** | ✅ Enforces `isAllowedForDecryption` | ✅ Same | Matches Hardhat v2, fixes gap in v3 pre-Phase 7 |
| **ACL Enforcement (User Decrypt)** | ✅ Enforces `isAllowed(handle, user)` | ✅ Same | Matches Hardhat v2, fixes gap in v3 pre-Phase 7 |
| **Type Validation** | ✅ Validates type compatibility | ✅ Same | Catches type mismatches in tests |
| **Type Clamping** | ✅ Clamps to type width (e.g., euint8 wraps at 256) | ✅ Same | Matches modular arithmetic behavior |
| **Power-of-2 Validation** | ✅ `fheRandBounded` reverts on non-power-of-2 | ✅ Same | Enforces production constraint |
| **Input Proof Verification** | ✅ Real `InputVerifier.sol` on-chain | ✅ Same | **Better than Hardhat v3** (only client-side) |
| **Reencryption Validation** | ✅ Time-bound + contract allowlist | ✅ Same | Full delegation flow (Phase 1) |

#### ⚠️ Simplified for Testing (Documented Tradeoffs)

| Feature | Foundry Behavior | Production Behavior | Impact |
|---------|-----------------|---------------------|--------|
| **KMS Signatures** | ⚠️ Accept all signatures | ✅ Threshold multi-sig required | Tests can't validate KMS threshold requirements |
| **Randomness** | ⚠️ Deterministic keccak256 | ✅ Threshold-encrypted RNG | Tests are reproducible but not cryptographically random |
| **Key Generation** | ⚠️ Simple ECDSA keypairs | ✅ WASM tkms keypairs | Tests use mock keys, not production key format |
| **Gas Costs** | ⚠️ Only SSTORE gas | ✅ FHE operations cost more | Gas snapshots won't match production costs |
| **Seed Parameter** | ⚠️ Not implemented | ✅ Used for deterministic randomness | `fheRand(seed)` ignores seed in both Hardhat and Foundry |

#### 🎯 What We Gain with Foundry

- **Stronger input verification** — Real on-chain `InputVerifier.sol` (better than Hardhat v3 client-only validation)
- **ACL enforcement by default** — Catches permission bugs that Hardhat v3 pre-Phase 7 would miss
- **Fuzz testing** — Automatically test FHE operations across random inputs
- **Invariant testing** — Verify encrypted state properties hold under arbitrary sequences
- **Full EVM trace** — `forge test -vvvv` shows every call through the mock
- **Gas snapshots** — Built-in gas reporting per test
- **No process spawn overhead** — Everything runs in a single EVM execution
- **Parallel test execution** — No singleton state issues (each test gets fresh EVM)

---

## 6. Implementation Roadmap

### Phase 1: Core Mock Library with ACL Enforcement (MVP)

**Deliverables:**
- `MockFHEVMExecutor` implementing all 28 `IFHEVMExecutor` operations with:
  - Type tracking (`handleTypes` mapping)
  - Type validation (binary operations check type compatibility)
  - Type clamping (results wrap at type width)
  - Power-of-2 validation for `fheRandBounded`
- `MockACL` implementing all 13 `IACL` functions with:
  - `isAllowedForDecryption()` enforcement (public decrypt)
  - `isAllowed()` enforcement (user decrypt)
  - Delegation support (`delegateForUserDecryption`)
- Real `InputVerifier` deployment with mock signers
- `MockKMSVerifier` implementing all 3 `IKMSVerifier` functions (accept all)
- `FhevmTest` base contract with:
  - Separate decrypt helpers (`decryptPublic`, `decryptUser`, `userDecryptWithDelegation`)
  - Type-safe encrypt/decrypt helpers for all `euint*` types
  - Reencryption helpers with time-bound + contract allowlist validation

**Validation:**
- Port the `EncryptedERC20` example tests from Hardhat to Foundry
- Verify contracts using `FHE.*` work unchanged against mocks
- Fuzz test all 28 FHE operations for correctness and type safety
- Test ACL enforcement (public/user decrypt rejection scenarios)
- Test reencryption delegation with expiry and allowlists

### Phase 2: Developer Experience

**Deliverables:**
- Forge scripts for common workflows (deploy, setup, decrypt CLI)
- Foundry-native assertions (`assertDecryptedEq`, `assertPublicDecryptedEq`)
- Input builder helpers mirroring the Hardhat fluent API
- Gas reporting integration for FHE operation costs (optional)
- Example test suite demonstrating all patterns
- Documentation: testing patterns, tradeoffs, migration from Hardhat

### Phase 3: Advanced Testing (Optional)

**Deliverables:**
- FFI bridge module for real WASM crypto (key generation, proof verification)
- Invariant test helpers for encrypted state properties
- Fork testing support (mock coprocessor on mainnet forks)
- CI/CD integration guide
- Performance benchmarking tools

---

## 7. Open Questions

| Question | Impact | Status |
|----------|--------|--------|
| ~~How is type width encoded?~~ | Type tracking implementation | ✅ **Resolved:** Use `handleTypes` mapping + `FheType` enum |
| ~~How does `fheRandBounded` work?~~ | Random validation | ✅ **Resolved:** Requires power-of-2, reverts with `NotPowerOfTwo()` |
| Does `vm.etch` copy storage? | Mock initialization strategy | ✅ **Known:** Bytecode only — storage needs separate handling |
| Can `ZamaConfig` addresses work with Foundry chainId? | Address configuration | ✅ **Resolved:** Reuse chainId 31337 addresses |
| What handle encoding does production use? | Handle format compatibility | ⚠️ **Needs verification** during implementation |
| Transient storage (EIP-1153) in ACL `allowTransient`? | ACL implementation | ⚠️ **Needs verification** — may need `TSTORE/TLOAD` vs `mapping` |

---

## 8. References

### FHEVM Library
- Source: `/Users/msaug/zama/fhevm/library-solidity`
- Interfaces: `IFHEVMExecutor`, `IACL`, `IKMSVerifier`
- Config: `ZamaConfig.sol` per-network address configuration
- Host Contracts: `InputVerifier.sol`, `ACL.sol`, `KMSVerifier.sol`

### Hardhat Plugin
- Source: `/Users/msaug/zama/fhevm-mocks/packages/hardhat-plugin-v3`
- Core: `FhevmEnvironment.ts` (997 lines), `network.ts` (870 lines)
- Mock runtime: `@fhevm/mock-utils` (3,662 lines TypeScript + WASM)
- Phase 7 Bug Fixes: ACL enforcement, explicit errors

### Foundry
- [Cheatcodes Reference](https://getfoundry.sh/reference/cheatcodes/overview)
- [vm.etch](https://getfoundry.sh/cheatcodes/etch) — bytecode replacement
- [vm.sign](https://getfoundry.sh/cheatcodes/sign) — ECDSA signature generation
- [Forge Standard Library](https://getfoundry.sh/forge/tests/forge-std/)
- [Foundry Book](https://book.getfoundry.sh/) — comprehensive documentation

---

## Appendix: Critical Design Decisions

### A. Why Enforce ACL in Mocks?

The Hardhat v3 plugin (pre-Phase 7) had bugs where ACL checks were skipped in the mock. This caused tests to pass when production would fail. Foundry enforces ACL checks by default to match production behavior and catch permission bugs early.

**Tradeoff:** Tests must explicitly call `allowForDecryption()` or `allow()`. This is intentional — it mirrors production requirements and prevents false confidence.

### B. Why Real InputVerifier?

Deploying the real `InputVerifier.sol` contract (vs mocking it) provides:
1. **Stronger verification** than Hardhat v3 (client-side only)
2. **Production-parity** signature validation
3. **Real EIP-712** digest computation and ECDSA recovery

Using `vm.sign()` for test signatures is sufficient — no FFI needed for most tests.

### C. Why Three Decrypt Modes?

Production has three distinct flows with different security models:
- **Public decrypt:** Requires `allowForDecryption` (anyone can read after marking public)
- **User decrypt:** Requires persistent `allow` permission (only authorized users)
- **Reencryption:** Requires delegation signature + time bounds + contract allowlist

Providing separate helpers (`decryptPublic`, `decryptUser`, `userDecryptWithDelegation`) makes tests explicit about which security model they're testing.

The simple `decryptUint64()` helper skips all checks for quick iteration but should be avoided in production-parity tests.

### D. Why Type Tracking?

Production FHE operations are strongly typed — adding a `euint8` to a `euint64` would fail. Mocks without type tracking can't catch these bugs. The `handleTypes` mapping enables:
- Type mismatch detection (fail tests on invalid operations)
- Correct clamping (euint8 wraps at 256, not 2^64)
- Production-equivalent overflow behavior

**Tradeoff:** Slightly more complex mock implementation, but catches real bugs in tests.

---

## 9. Test Specification Tree (TDD Branching Spec)

This section defines **every test case** that the Foundry mock library must pass before shipping. Each `it should` leaf becomes a test function. Each `When` becomes a `describe` / context block. The tree is exhaustive — if a branch isn't here, it's not tested.

> **Source of truth:** Derived from reading the Hardhat v3 plugin (`packages/hardhat-plugin-v3`), mock-utils (`packages/mock-utils`), and host-contracts (`@fhevm/host-contracts`) implementations. See `.claude/cache/scout-*.md` for raw findings.

---

### 9.1 FHE Binary Operations

Covers: `fheAdd`, `fheSub`, `fheMul`, `fheDiv`, `fheRem`, `fheMin`, `fheMax`, `fheEq`, `fheNe`, `fheGt`, `fheGe`, `fheLt`, `fheLe`, `fheBitAnd`, `fheBitOr`, `fheBitXor`, `fheShl`, `fheShr`, `fheRotl`, `fheRotr`

```
BinaryOp(lhs, rhs, scalarByte)
├── When scalarByte > 0x01
│   └── it should revert with ScalarByteIsNotBoolean
├── When scalarByte == 0x00 (encrypted-encrypted mode)
│   ├── When lhs handle does not exist in DB
│   │   └── it should revert (handle not found)
│   ├── When rhs handle does not exist in DB
│   │   └── it should revert (handle not found)
│   ├── When lhs type != rhs type
│   │   └── it should revert with IncompatibleTypes
│   ├── When lhs type not in supported types for this op
│   │   └── it should revert with UnsupportedType
│   ├── When ACL: msg.sender not allowed on lhs
│   │   └── it should revert with ACLNotAllowed(lhs, msg.sender)
│   ├── When ACL: msg.sender not allowed on rhs
│   │   └── it should revert with ACLNotAllowed(rhs, msg.sender)
│   └── When all checks pass (happy path)
│       ├── it should return a new handle with correct type
│       ├── it should grant allowTransient on result to msg.sender
│       └── it should store correct plaintext (see per-op rules below)
├── When scalarByte == 0x01 (scalar mode)
│   ├── When lhs handle does not exist in DB
│   │   └── it should revert (handle not found)
│   ├── When lhs type not in supported types for this op
│   │   └── it should revert with UnsupportedType
│   ├── When ACL: msg.sender not allowed on lhs
│   │   └── it should revert with ACLNotAllowed(lhs, msg.sender)
│   ├── (no ACL check on rhs — it's a raw scalar)
│   ├── (no type check on rhs — scalar is raw bytes32)
│   └── When all checks pass (happy path)
│       ├── it should treat rhs as plaintext bigint from bytes32
│       ├── it should return a new handle with lhs type
│       ├── it should grant allowTransient on result to msg.sender
│       └── it should store correct plaintext (see per-op rules below)
```

#### 9.1.1 Arithmetic Clamping Rules

```
fheAdd(a, b)
├── it should compute (a + b) % 2^bitWidth
└── it should wrap on overflow (e.g. uint8: 200 + 100 = 44)

fheSub(a, b)
├── it should compute (a - b + 2^bitWidth) % 2^bitWidth when a < b
└── it should compute (a - b) when a >= b

fheMul(a, b)
├── it should compute (a * b) % 2^bitWidth
└── it should wrap on overflow

fheDiv(lhs, rhs, scalarByte)
├── When scalarByte == 0x00 (non-scalar)
│   └── it should revert with IsNotScalar
├── When scalarByte == 0x01 AND rhs == 0
│   └── it should revert with DivisionByZero
├── When scalarByte == 0x01 AND rhs != 0
│   └── it should compute lhs / rhs (integer division, no clamping needed)

fheRem(lhs, rhs, scalarByte)
├── When scalarByte == 0x00 (non-scalar)
│   └── it should revert with IsNotScalar
├── When scalarByte == 0x01 AND rhs == 0
│   └── it should revert with DivisionByZero
├── When scalarByte == 0x01 AND rhs != 0
│   └── it should compute lhs % rhs (no clamping needed)
```

#### 9.1.2 Comparison Rules

```
fheEq / fheNe / fheGt / fheGe / fheLt / fheLe
├── it should return a handle of type ebool
├── it should store 1 (true) or 0 (false) as plaintext
└── it should NOT clamp (result is always 0 or 1)
```

#### 9.1.3 Bitwise Rules

```
fheBitAnd / fheBitOr / fheBitXor
├── it should compute bitwise operation
└── it should clamp result: result % 2^bitWidth
```

#### 9.1.4 Shift Rules

```
fheShl(lhs, rhs)
├── it should compute lhs << (rhs % bitWidth)
│   (shift amount bounded to prevent over-shift)
└── it should clamp result: result % 2^bitWidth

fheShr(lhs, rhs)
├── it should compute lhs >> (rhs % bitWidth)
└── it should clamp result: result % 2^bitWidth
```

#### 9.1.5 Rotate Rules

```
fheRotl(lhs, rhs)
├── it should compute rotation left by (rhs % bitWidth)
└── it should clamp result: result % 2^bitWidth

fheRotr(lhs, rhs)
├── it should compute rotation right by (rhs % bitWidth)
└── it should clamp result: result % 2^bitWidth
```

#### 9.1.6 Min/Max Rules

```
fheMin / fheMax
├── it should return one of the input values (no clamping)
├── fheMin: it should store min(a, b)
└── fheMax: it should store max(a, b)
```

---

### 9.2 FHE Unary Operations

Covers: `fheNeg`, `fheNot`

```
UnaryOp(ct)
├── When ct handle does not exist in DB
│   └── it should revert (handle not found)
├── When ct type not in supported types
│   └── it should revert with UnsupportedType
├── When ACL: msg.sender not allowed on ct
│   └── it should revert with ACLNotAllowed
└── When all checks pass (happy path)
    ├── it should return a new handle with same type as input
    ├── it should grant allowTransient on result to msg.sender
    └── it should store correct plaintext (see per-op rules below)
```

#### 9.2.1 fheNeg

```
fheNeg(ct)
├── it should compute two's complement: (~value + 1) % 2^bitWidth
├── When ct is ebool
│   └── it should revert with UnsupportedType (Bool does not support neg)
├── When ct is euint8(5)
│   └── it should return 251
└── When ct is euint8(0)
    └── it should return 0
```

#### 9.2.2 fheNot

```
fheNot(ct)
├── it should compute bitwise NOT: ~value & ((1 << bitWidth) - 1)
├── When ct is ebool
│   └── it should be supported (Bool supports "not")
├── When ct is euint8(5)
│   └── it should return 250
└── When ct is euint8(0)
    └── it should return 255
```

---

### 9.3 FHE Special Operations

#### 9.3.1 trivialEncrypt

```
trivialEncrypt(plaintext, toType)
├── When toType not in supported types (Bool, Uint8-Uint256)
│   └── it should revert with UnsupportedType
├── When all checks pass
│   ├── it should return a new handle of type toType
│   ├── it should be deterministic (same pt + type → same handle)
│   ├── it should store the raw plaintext (NO clamping at encrypt time)
│   ├── it should grant allowTransient on result to msg.sender
│   └── it should allow values exceeding type width
│       (clamping deferred to operations, e.g. trivialEncrypt(300, Uint8) stores 300)
```

#### 9.3.2 cast

```
cast(ct, toType)
├── When ACL: msg.sender not allowed on ct
│   └── it should revert with ACLNotAllowed
├── When toType == ebool
│   └── it should revert with UnsupportedType (cannot cast TO ebool — use fheNe)
├── When toType == current type of ct
│   └── it should revert with InvalidType (casting to same type)
├── When toType not in supported output types
│   └── it should revert with UnsupportedType
├── When all checks pass — downcast (e.g. euint256 → euint8)
│   ├── it should clamp: plaintext % 2^targetBitWidth
│   └── it should return handle of new type
├── When all checks pass — upcast (e.g. euint8 → euint64)
│   ├── it should preserve plaintext value (no modification)
│   └── it should return handle of new type
└── it should grant allowTransient on result to msg.sender
```

#### 9.3.3 fheRand

```
fheRand(randType)
├── When randType not in supported types (Bool, Uint8-Uint256)
│   └── it should revert with UnsupportedType
├── When all checks pass
│   ├── it should return a handle of type randType
│   ├── it should store a random value in [0, 2^bitWidth)
│   ├── it should use deterministic seed (keccak256 of counter + block data)
│   ├── it should increment internal counter
│   ├── it should grant allowTransient on result to msg.sender
│   └── it should produce different values on successive calls
```

#### 9.3.4 fheRandBounded

```
fheRandBounded(upperBound, randType)
├── When randType not in supported types (Uint8-Uint256, NOT Bool)
│   └── it should revert with UnsupportedType
├── When upperBound is NOT a power of 2
│   └── it should revert with NotPowerOfTwo
├── When upperBound exceeds max value for type
│   └── it should revert with UpperBoundAboveMaxTypeValue
│       (e.g. upperBound=512 for Uint8 where max is 256)
├── When upperBound == 0
│   └── it should revert with NotPowerOfTwo (0 is not power of 2)
├── When all checks pass
│   ├── it should return a handle of type randType
│   ├── it should store a random value in [0, upperBound)
│   ├── it should use deterministic seed
│   ├── it should increment internal counter
│   └── it should grant allowTransient on result to msg.sender
```

#### 9.3.5 fheIfThenElse

```
fheIfThenElse(control, ifTrue, ifFalse)
├── When control type is NOT ebool
│   └── it should revert with UnsupportedType
├── When ifTrue type != ifFalse type
│   └── it should revert with IncompatibleTypes
├── When ACL: msg.sender not allowed on control
│   └── it should revert with ACLNotAllowed
├── When ACL: msg.sender not allowed on ifTrue
│   └── it should revert with ACLNotAllowed
├── When ACL: msg.sender not allowed on ifFalse
│   └── it should revert with ACLNotAllowed
├── When control decrypts to 1 (true)
│   ├── it should return ifTrue's plaintext
│   └── it should return a handle of ifTrue/ifFalse's type (NOT ebool)
├── When control decrypts to 0 (false)
│   ├── it should return ifFalse's plaintext
│   └── it should return a handle of ifTrue/ifFalse's type (NOT ebool)
└── it should grant allowTransient on result to msg.sender
```

---

### 9.4 Input Verification

Covers: `verifyInput(inputHandle, callerAddress, inputProof, fheType)`

```
verifyInput(inputHandle, callerAddress, inputProof, fheType)
├── When inputProof is empty
│   └── it should revert with EmptyInputProof
├── When inputProof is too short for declared numHandles/numSigners
│   └── it should revert with DeserializingInputProofFail
├── When chainId in handle != block.chainid
│   └── it should revert with InvalidChainId
├── When index byte in handle >= numHandles in proof
│   └── it should revert with InvalidIndex
├── When index byte in handle > 254
│   └── it should revert with InvalidIndex
├── When any handle in proof has wrong version byte
│   └── it should revert with InvalidHandleVersion
├── When inputHandle != listHandles[indexHandle] in proof
│   └── it should revert with InvalidInputHandle
├── When EIP-712 signature is invalid (wrong signer)
│   └── it should revert with SignaturesVerificationFailed
├── When valid signatures < threshold
│   └── it should revert with SignatureThresholdNotReached
├── When recovered signer not in approved signer set
│   └── it should revert with InvalidSigner
└── When all checks pass (happy path)
    ├── it should return the verified handle (bytes32)
    ├── it should NOT automatically grant ACL permissions
    │   (caller must explicitly call ACL.allowTransient after)
    └── it should accept proof signed with mock signer key (vm.sign)

Handle Encoding Format
├── Bytes 0-20: hash21 (keccak prefix)
├── Byte 21: index (0-254 for inputs, 0xff for computed)
├── Bytes 22-29: chainId (big-endian uint64)
├── Byte 30: FHE type enum
└── Byte 31: version byte
```

---

### 9.5 ACL Permissions

#### 9.5.1 allow(handle, account)

```
allow(handle, account)
├── When contract is paused
│   └── it should revert with EnforcedPause
├── When msg.sender is on deny list
│   └── it should revert with SenderDenied(msg.sender)
├── When msg.sender does NOT have permission on handle
│   └── it should revert with SenderNotAllowed(msg.sender)
└── When all checks pass
    ├── it should set persistent permission: persistAllowed[handle][account] = true
    ├── it should emit Allowed(msg.sender, account, handle)
    └── it should allow account to subsequently grant to others (permission chain)
```

#### 9.5.2 allowTransient(handle, account)

```
allowTransient(handle, account)
├── When contract is paused
│   └── it should revert with EnforcedPause
├── When msg.sender is FHEVMExecutor
│   └── it should succeed WITHOUT any permission check (special privilege)
├── When msg.sender is NOT FHEVMExecutor
│   ├── When msg.sender is on deny list
│   │   └── it should revert with SenderDenied(msg.sender)
│   ├── When msg.sender does NOT have permission on handle
│   │   └── it should revert with SenderNotAllowed(msg.sender)
│   └── When all checks pass
│       └── it should set transient permission (EIP-1153 tstore)
├── it should grant permission only for the current transaction
└── it should be clearable after transaction ends
```

#### 9.5.3 isAllowed(handle, account)

```
isAllowed(handle, account)
├── When account has persistent permission only
│   └── it should return true
├── When account has transient permission only
│   └── it should return true
├── When account has both persistent and transient
│   └── it should return true
├── When account has neither
│   └── it should return false
└── it should be a view function (no state changes)
```

#### 9.5.4 allowForDecryption(handlesList)

```
allowForDecryption(handlesList)
├── When handlesList is empty
│   └── it should revert with HandlesListIsEmpty
├── When contract is paused
│   └── it should revert with EnforcedPause
├── When msg.sender is on deny list
│   └── it should revert with SenderDenied(msg.sender)
├── When msg.sender lacks permission on ANY handle in list
│   └── it should revert with SenderNotAllowed(msg.sender)
└── When all checks pass
    ├── it should set allowedForDecryption[handle] = true for each handle
    ├── it should emit AllowedForDecryption(msg.sender, handlesList)
    └── it should work with multiple handles in a single call
```

#### 9.5.5 isAllowedForDecryption(handle)

```
isAllowedForDecryption(handle)
├── When handle was marked via allowForDecryption
│   └── it should return true
├── When handle was NOT marked
│   └── it should return false
└── it should be a view function (no state changes)
```

#### 9.5.6 delegateForUserDecryption(delegate, contractAddress, expirationDate)

```
delegateForUserDecryption(delegate, contractAddress, expirationDate)
├── When contract is paused
│   └── it should revert with EnforcedPause
├── When expirationDate < block.timestamp + 1 hour
│   └── it should revert with ExpirationDateBeforeOneHour
├── When msg.sender == contractAddress
│   └── it should revert with SenderCannotBeContractAddress
├── When msg.sender == delegate
│   └── it should revert with SenderCannotBeDelegate
├── When delegate == contractAddress
│   └── it should revert with DelegateCannotBeContractAddress
├── When delegating/revoking twice in the same block
│   └── it should revert with AlreadyDelegatedOrRevokedInSameBlock
├── When setting same expirationDate as already set
│   └── it should revert with ExpirationDateAlreadySetToSameValue
└── When all checks pass
    ├── it should store delegation: delegations[sender][delegate][contract].expirationDate
    ├── it should emit DelegatedForUserDecryption event
    └── it should be queryable via isHandleDelegatedForUserDecryption
```

#### 9.5.7 isHandleDelegatedForUserDecryption(delegator, delegate, contractAddress, handle)

```
isHandleDelegatedForUserDecryption(delegator, delegate, contractAddress, handle)
├── When delegator lacks persistent permission on handle
│   └── it should return false
├── When contractAddress lacks persistent permission on handle
│   └── it should return false
├── When delegation is expired (expirationDate < block.timestamp)
│   └── it should return false
├── When all conditions met
│   └── it should return true
└── it should be a view function
```

#### 9.5.8 multicall(data)

```
multicall(data[])
├── When any inner call reverts
│   └── it should propagate the revert
├── When all inner calls succeed
│   └── it should return array of results
└── it should execute calls in order via delegatecall
```

---

### 9.6 Public Decryption

Covers: the mock public decrypt flow (simplified from production async callback pattern).

```
publicDecrypt(handles[])
├── When any handle is NOT marked via allowForDecryption
│   └── it should revert with "Handle {h} is not allowed for public decryption!"
├── When handle format is invalid
│   └── it should revert with "Invalid encrypted handle"
├── When handle has no decrypted value in mock DB
│   └── it should revert with "No decrypted value found for handle"
├── When multiple handles provided
│   ├── it should ACL-check each handle individually
│   ├── it should return all cleartext values
│   └── it should ABI-encode clear values as uint256[]
└── When all checks pass (happy path, single handle)
    ├── it should verify isAllowedForDecryption(handle) == true
    ├── it should return the correct plaintext value
    └── it should work for all encrypted types (bool, uint8-uint256, address)

Note: Mock simplifications vs production
├── No async callback pattern (synchronous return)
├── No requestID / callback selector
├── KMS signature generation exists but threshold is mock-configured
└── No fulfillDecryption callback execution
```

---

### 9.7 User Decryption

Covers: `relayer_v1_userDecrypt` (off-chain RPC-based decryption).

```
userDecrypt(handles[], publicKey, signature, contractAddresses[], userAddress, startTimestamp, durationDays)
│
├── Payload Validation
│   ├── When contractAddresses is empty
│   │   └── it should revert with "contractAddresses is empty"
│   ├── When contractAddresses.length > 10
│   │   └── it should revert with "contractAddresses max length of 10 exceeded"
│   └── When publicKey is empty
│       └── it should revert with "Invalid user decrypt publicKey: publicKey is empty"
│
├── Deadline Validation
│   ├── When durationDays == 0
│   │   └── it should revert with "durationDays is null"
│   ├── When durationDays > 365
│   │   └── it should revert with "durationDays is above max duration of 365"
│   ├── When startTimestamp is in the future
│   │   └── it should revert with "startTimestamp is set in the future"
│   └── When startTimestamp + (durationDays * 86400) < now (expired)
│       └── it should revert with "User decrypt request has expired"
│
├── ACL Validation
│   ├── When user does NOT have persistAllowed on handle
│   │   └── it should revert with "User {addr} is not authorized to user decrypt handle {h}!"
│   ├── When contract does NOT have persistAllowed on handle
│   │   └── it should revert with "dapp contract {addr} is not authorized to user decrypt handle {h}!"
│   ├── When userAddress == contractAddress
│   │   └── it should revert with "userAddress should not be equal to contractAddress"
│   └── Note: transient permissions do NOT count — only persistAllowed
│
├── Contract Allowlist Validation
│   └── When handle's contract address NOT in signed contractAddresses list
│       └── it should revert with "Contract address {addr} associated to handle {h} is not listed..."
│
├── EIP-712 Signature Validation
│   └── When recovered signer != userAddress
│       └── it should revert with "Invalid EIP-712 signature!"
│
└── When all checks pass (happy path)
    ├── it should return decrypted plaintext for each handle
    ├── it should format ebool as boolean (0x00 / 0x01)
    ├── it should format eaddress as checksummed address
    ├── it should format euint* as hex-encoded bigint
    └── it should return "0x" for missing/unknown handles
```

---

### 9.8 Reencryption / Delegated User Decryption

> **Note:** Delegated decrypt (`delegatedUserDecrypt`) is **NOT YET IMPLEMENTED** in the Hardhat v3 mock. The stub exists but throws "Not yet implemented". For Foundry, we implement the delegation flow based on the ACL contract's `delegateForUserDecryption` + `isHandleDelegatedForUserDecryption` and the EIP-712 type that exists but is unused.

```
delegatedUserDecrypt(handles[], delegatorAddress, delegateAddress, ...)
│
├── Delegation Existence
│   ├── When no delegation exists from delegator to delegate for contract
│   │   └── it should revert with "No valid delegation found"
│   └── When delegation exists
│       └── continue to validation
│
├── Time-Bound Validation
│   ├── When delegation is expired (expirationDate < block.timestamp)
│   │   └── it should revert with "Delegation expired"
│   └── When delegation is still valid
│       └── continue
│
├── ACL Checks (on DELEGATOR, not delegatee)
│   ├── When delegator does NOT have persistAllowed on handle
│   │   └── it should revert with "Delegator not allowed to decrypt"
│   ├── When contract does NOT have persistAllowed on handle
│   │   └── it should revert with "Contract not allowed to decrypt"
│   └── Note: delegatee does NOT need ACL permission — delegation grants access
│
├── Contract Allowlist Validation
│   ├── When contractAddresses.length > 10
│   │   └── it should revert
│   └── When handle's contract NOT in allowlist
│       └── it should revert
│
├── EIP-712 Delegation Signature
│   ├── When signature does not recover to delegatorAddress
│   │   └── it should revert with "Invalid delegation signature"
│   └── Signed fields: publicKey, contractAddresses, delegatorAddress, startTimestamp, durationDays
│
└── When all checks pass (happy path)
    ├── it should return decrypted plaintext for each handle
    └── it should use same type formatting as user decrypt (bool, address, uint*)
```

---

### 9.9 FhevmTest Base Contract (Setup & Helpers)

```
FhevmTest.setUp()
├── it should deploy MockFHEVMExecutor at EXECUTOR_ADDR
├── it should deploy MockACL at ACL_ADDR
├── it should deploy MockKMSVerifier at KMS_ADDR
├── it should deploy real InputVerifier at INPUT_VERIFIER_ADDR
├── it should initialize InputVerifier with mock signer (threshold=1)
├── it should make FHE.assertCoprocessorInitialized() pass
└── it should use chainId 31337 addresses

encryptUint64(value) → (handle, inputProof)
├── it should return a valid handle of type euint64
├── it should store plaintext in mock executor
├── it should produce a valid EIP-712 signed input proof
└── it should be verifiable by the real InputVerifier

decryptPublic(handle)
├── When handle NOT marked for public decryption
│   └── it should revert with "Not marked for public decryption"
└── When handle IS marked
    └── it should return the correct plaintext

decryptUser(handle, user)
├── When user NOT allowed on handle (ACL)
│   └── it should revert with "User not allowed to decrypt"
└── When user IS allowed
    └── it should return the correct plaintext

decryptUint64(handle) [simple helper]
├── it should return plaintext WITHOUT any ACL check
└── it should be usable for quick iteration (not production-parity)

assertDecryptedEq(handle, expected)
├── it should pass when plaintext == expected
└── it should fail when plaintext != expected

assertPublicDecryptedEq(handle, expected)
├── it should check isAllowedForDecryption before comparing
├── it should pass when allowed AND plaintext == expected
└── it should revert when NOT allowed for decryption
```

---

### 9.10 Cross-Cutting Concerns

```
Type Width Support
├── For each type: ebool, euint8, euint16, euint32, euint64, euint128, euint256
│   ├── it should track type in handleTypes mapping
│   ├── it should clamp to correct bit width
│   └── it should support all applicable operations for that type

Handle Counter
├── it should produce unique handles for each operation
├── it should increment monotonically
└── it should be deterministic (reproducible test runs)

ACL Auto-Grant on FHE Operations
├── After every FHE operation (add, sub, mul, etc.)
│   ├── it should call ACL.allowTransient(resultHandle, msg.sender)
│   └── it should use FHEVMExecutor's special privilege (no prior permission needed)

Gas Metering (documented simplification)
├── Mock operations only cost SSTORE gas
└── Does NOT match production FHE gas costs
```
