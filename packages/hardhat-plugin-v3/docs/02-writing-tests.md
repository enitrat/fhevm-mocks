# Writing FHEVM Tests

Testing FHE contracts is different from testing regular Solidity. You can't just
call a function and check the return value — encrypted results are opaque
handles, not readable numbers. To know whether your contract computed the right
answer, you have to *decrypt* the result and compare it to what you expected.

This guide builds up the testing toolkit piece by piece: encrypting inputs,
decrypting outputs, testing access control, and handling the patterns you'll use
in every FHE test you write.

## The Shape of an FHE Test

Every FHE test follows the same arc:

1. **Deploy** the contract.
2. **Encrypt** input values on the client side.
3. **Send** encrypted inputs to the contract.
4. **Trigger** computation (the contract operates on ciphertext).
5. **Read** the encrypted result handle from the contract.
6. **Decrypt** the handle and assert the plaintext matches your expectation.

If you skip step 6 — if you only check that the encrypted handle is non-zero,
or that the transaction didn't revert — you haven't actually tested anything.
The mock coprocessor faithfully computes on encrypted data, and your tests
should verify those computations.

## Connecting to the Runtime

In Hardhat v3, the `fhevm` API lives on *network connections*, not on the global
`hre` object. You get it by calling `network.connect()`:

```typescript
import { network } from "hardhat";

const { ethers, fhevm } = await network.connect();
```

This gives you two things: the familiar `ethers` object for contract interaction,
and the `fhevm` object for encryption and decryption. Each network connection has
its own provider context, which matters when you're working with multiple
connections or simulating different users.

## Encrypting Values

The encryption API uses a builder pattern. You create an input builder, add
values to it, and then encrypt everything at once:

```typescript
const input = fhevm.createEncryptedInput(contractAddress, alice.address);
input.add32(42);
const { handles, inputProof } = await input.encrypt();
```

The builder accepts values of different FHE types:

| Method | Solidity Type | Value Range |
|--------|---------------|-------------|
| `add8(n)` | `externalEuint8` | 0 – 255 |
| `add16(n)` | `externalEuint16` | 0 – 65,535 |
| `add32(n)` | `externalEuint32` | 0 – 2^32 - 1 |
| `add64(n)` | `externalEuint64` | 0 – 2^64 - 1 |
| `add128(n)` | `externalEuint128` | 0 – 2^128 - 1 |
| `add256(n)` | `externalEuint256` | 0 – 2^256 - 1 |
| `addBool(b)` | `externalEbool` | true / false |
| `addAddress(addr)` | `externalEaddress` | 20-byte address |

You can add multiple values to a single input. The `handles` array comes back in
the same order:

```typescript
const input = fhevm.createEncryptedInput(contractAddress, alice.address);
input.add32(100);
input.add32(50);
const { handles, inputProof } = await input.encrypt();

// handles[0] → encrypted 100
// handles[1] → encrypted 50
// Both share the same inputProof
await contract.doSomething(handles[0], handles[1], inputProof);
```

## Decrypting Results

This is the part people get wrong. After a contract produces an encrypted result,
you need to explicitly decrypt it to check the value.

### User Decryption

*User decryption* requires a signer — the mock coprocessor checks that this user
has ACL permission to read the handle. Use this when the contract called
`FHE.allow(result, msg.sender)`:

```typescript
import { FhevmType } from "@fhevm/mock-utils";

const clearValue = await fhevm.userDecryptEuint(
  FhevmType.euint32,     // the FHE type
  encryptedHandle,       // the handle from the contract
  contractAddress,       // which contract owns it
  alice,                 // the signer requesting decryption
);
```

There are type-specific variants for booleans and addresses:

```typescript
const clearBool = await fhevm.userDecryptEbool(handle, contractAddress, alice);
const clearAddr = await fhevm.userDecryptEaddress(handle, contractAddress, alice);
```

### Public Decryption

Some values are meant to be publicly readable — think of a decrypted election
result or a revealed auction winner. For these, the contract calls
`FHE.allowPublic(result)`, and anyone can decrypt without proving identity:

```typescript
const clearValue = await fhevm.publicDecryptEuint(FhevmType.euint32, handle);
const clearBool = await fhevm.publicDecryptEbool(handle);
const clearAddr = await fhevm.publicDecryptEaddress(handle);
```

### The Cardinal Rule

Never do this:

```typescript
// WRONG — this tests nothing
const encryptedResult = await contract.result();
assert.notEqual(encryptedResult, 0n);
```

An encrypted handle is an opaque reference. It's not zero because it's a hash,
not because the underlying value is non-zero. This assertion would pass even if
the FHE computation was completely broken.

Always decrypt:

```typescript
// RIGHT — this tests the actual computation
const encryptedResult = await contract.result();
const clear = await fhevm.userDecryptEuint(
  FhevmType.euint32, encryptedResult, contractAddress, alice,
);
assert.equal(clear, 42n);
```

## Testing Access Control

One of FHE's most powerful features is fine-grained access control. The ACL
determines who can decrypt which handles. Let's test that it actually works.

Consider a contract that stores a secret value and only lets the owner read it:

```typescript
it("only allows the owner to decrypt", async () => {
  const { ethers, fhevm } = await network.connect();
  const [alice, bob] = await ethers.getSigners();

  const contract = await ethers.deployContract("SecretValue", alice);
  const contractAddress = await contract.getAddress();

  // Alice stores an encrypted value
  const input = fhevm.createEncryptedInput(contractAddress, alice.address);
  input.add32(42);
  const { handles, inputProof } = await input.encrypt();
  await (await contract.store(handles[0], inputProof)).wait();

  const encryptedValue = await contract.value();

  // Alice can decrypt — she was granted access via FHE.allow()
  const aliceResult = await fhevm.userDecryptEuint(
    FhevmType.euint32, encryptedValue, contractAddress, alice,
  );
  assert.equal(aliceResult, 42n);

  // Bob cannot — the ACL rejects his request
  await assert.rejects(
    fhevm.userDecryptEuint(
      FhevmType.euint32, encryptedValue, contractAddress, bob,
    ),
  );
});
```

This is a pattern you'll use constantly. Every time your contract calls
`FHE.allow()`, you should test both the happy path (authorized user decrypts
successfully) and the sad path (unauthorized user gets rejected).

## Testing Sequential Operations

FHE contracts often build up state over multiple transactions — a counter that
increments, a balance that changes with each transfer. Here's how to test that:

```typescript
it("tracks encrypted counter through multiple increments", async () => {
  const { ethers, fhevm } = await network.connect();
  const [alice] = await ethers.getSigners();

  const contract = await ethers.deployContract("Counter", alice);
  const contractAddress = await contract.getAddress();
  await fhevm.assertCoprocessorInitialized(contractAddress, "Counter");

  // Increment three times
  await (await contract.increment()).wait();
  await (await contract.increment()).wait();
  await (await contract.increment()).wait();

  // Decrypt and verify
  const encryptedCount = await contract.count();
  const clearCount = await fhevm.userDecryptEuint(
    FhevmType.euint8, encryptedCount, contractAddress, alice,
  );
  assert.equal(clearCount, 3n);
});
```

The mock coprocessor tracks state correctly across transactions — each
`FHE.add()` in the contract produces a new handle with the updated value.

## Verifying Coprocessor Initialization

Before any FHE operation can work, the contract must have called
`FHE.setFHEVM(FHEVMConfig.defaultConfig())` in its constructor (typically
inherited from `ZamaEthereumConfig`). If it didn't, FHE operations will silently
produce garbage.

The plugin provides a check:

```typescript
await fhevm.assertCoprocessorInitialized(contractAddress, "MyContract");
```

This throws if the coprocessor isn't wired up. Call it right after deployment
in every test — it catches a class of bugs that are otherwise very confusing
to diagnose.

## Batch Decryption and EIP-712

For advanced scenarios — like a UI that needs to decrypt multiple values at once,
or a relayer service that decrypts on behalf of users — the plugin exposes
lower-level APIs.

### Generating a Keypair

```typescript
const keypair = fhevm.generateKeypair();
// keypair.publicKey and keypair.privateKey are hex strings
```

### Creating an EIP-712 Payload

```typescript
const eip712 = fhevm.createEIP712({
  publicKey: keypair.publicKey,
  contractAddresses: [contractAddress],
  startTimestamp: Math.floor(Date.now() / 1000),
  durationDays: 7,
});
```

### Batch User Decryption

```typescript
const results = await fhevm.userDecrypt({
  handles: [
    { handle: handle1, contractAddress },
    { handle: handle2, contractAddress },
  ],
  privateKey: keypair.privateKey,
  publicKey: keypair.publicKey,
  signature: eip712Signature,
  contractAddresses: [contractAddress],
  userAddress: alice.address,
  startTimestamp: Math.floor(Date.now() / 1000),
  durationDays: 7,
});
```

You won't need these for most tests — the typed helpers like
`userDecryptEuint()` handle the ceremony for you. But they're there when you
need to test EIP-712 signing flows or build custom decryption logic.

## Running Tests

The v3 plugin uses Node.js's built-in test runner:

```bash
# Compile contracts first
npx hardhat compile

# Run all tests
node --test "./test/**/*.test.ts"
```

Or wrap it in an npm script:

```json
{
  "scripts": {
    "test": "npx hardhat compile && node --test './test/**/*.test.ts'"
  }
}
```

## Patterns Worth Remembering

**Always check coprocessor initialization after deployment.** It's one line and
it saves hours of debugging.

**Decrypt everything you want to verify.** Encrypted handles are not values —
they're opaque references. The only way to know what's inside is to decrypt.

**Test both authorization and rejection.** If your contract grants access to
Alice, write one test where Alice decrypts successfully and another where Bob
gets rejected. The ACL is a security boundary — test it like one.

**Use appropriate types.** Don't use `euint256` when `euint32` suffices. Wider
types cost more gas on real networks, and using the right type catches overflow
bugs that wider types would hide.

## What's Next

- **[Deploying and Running Tests](./03-deploying-and-testing.md)** — Learn about
  the three runtime modes and when to use each.
- **[Writing Custom Tasks](./04-custom-tasks.md)** — Build CLI tools for
  interacting with deployed FHE contracts.
