# Getting Started

You want to write Solidity contracts that operate on encrypted data — where
balances, votes, or bids stay hidden even from the blockchain itself. The
`@fhevm/hardhat-plugin-v3` makes that possible inside Hardhat, giving you a
mock FHE runtime so you can develop and test locally before touching a real
network.

By the end of this guide you'll have a working project that compiles an FHE
contract, encrypts values, computes on them, and decrypts the result — all on
your machine, in seconds.

## What You'll Need

- **Node.js** on an even-numbered LTS version (18.x, 20.x, or 22.x). Odd
  versions aren't supported by the FHE toolchain.
- **Hardhat v3** — the plugin uses Hardhat's declarative plugin system, which
  doesn't exist in v2.

If you're starting from scratch:

```bash
mkdir my-fhevm-project && cd my-fhevm-project
npm init -y
npm install --save-dev hardhat@^3.0.0
```

## Installing the Plugin

The plugin itself, plus its peer dependencies:

```bash
npm install --save-dev \
  @fhevm/hardhat-plugin-v3 \
  @fhevm/mock-utils \
  @nomicfoundation/hardhat-ethers \
  ethers
```

Your contracts will need FHE types like `euint8` and `ebool`, so you'll also
want the Solidity library:

```bash
npm install --save-dev @fhevm/solidity
```

## Configuring Hardhat

Here's where things differ from v2. In Hardhat v2, you registered plugins
through side-effect imports (`import "@fhevm/hardhat-plugin"`). In v3,
registration is explicit — you import the plugin object and hand it to
`defineConfig()`:

```typescript
// hardhat.config.ts
import { defineConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-ethers";
import fhevmHardhatPlugin from "@fhevm/hardhat-plugin-v3";

export default defineConfig({
  plugins: [fhevmHardhatPlugin],
  solidity: {
    version: "0.8.28",
  },
});

```

That's all it takes. The plugin hooks into Hardhat's lifecycle automatically —
intercepting RPC calls, injecting the `fhevm` helper into network connections,
and registering the `fhevm` CLI tasks.

You can verify it worked:

```bash
npx hardhat --help
```

Under "AVAILABLE SUBTASKS" you should see entries like `fhevm setup`,
`fhevm user-decrypt`, and `fhevm public-decrypt`. In Hardhat v3, `fhevm` is a
*task scope* — its commands are subtasks separated by a space, not a colon.

## Your First FHE Contract

Let's write the simplest possible contract that does something meaningful with
encrypted data: take two encrypted 8-bit integers, add them, and let the caller
decrypt the result.

Create `contracts/APlusB.sol`:

```solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

import { FHE, euint8, externalEuint8 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract APlusB is ZamaEthereumConfig {
    euint8 private _a;
    euint8 private _b;
    euint8 private _result;

    function setA(externalEuint8 inputA, bytes calldata inputProof) external {
        _a = FHE.fromExternal(inputA, inputProof);
        FHE.allowThis(_a);
    }

    function setB(externalEuint8 inputB, bytes calldata inputProof) external {
        _b = FHE.fromExternal(inputB, inputProof);
        FHE.allowThis(_b);
    }

    function compute() external {
        _result = FHE.add(_a, _b);
        FHE.allowThis(_result);
        FHE.allow(_result, msg.sender);
    }

    function result() external view returns (euint8) {
        return _result;
    }
}

```

A few things to notice:

- `externalEuint8` is the type for encrypted values coming *into* the contract
  from a user. The contract calls `FHE.fromExternal()` to validate the proof and
  convert it to an internal `euint8`.
- `FHE.allowThis()` grants the contract itself permission to read the value
  later. `FHE.allow(handle, address)` grants permission to a specific user.
  Without these ACL calls, nobody can decrypt the result.
- The actual computation — `FHE.add(_a, _b)` — looks just like regular
  arithmetic, but it operates on encrypted data.

## Your First Test

Now let's prove it works. Create `test/aplusb.test.ts`:

```typescript
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FhevmType } from "@fhevm/mock-utils";
import { network } from "hardhat";

describe("APlusB", () => {
  it("adds two encrypted values and decrypts the result", async () => {
    const { ethers, fhevm } = await network.connect();
    const [alice] = await ethers.getSigners();
    if (alice === undefined) throw new Error("No signers available");

    // Deploy
    const contract = await ethers.deployContract("APlusB", alice);
    await contract.waitForDeployment();
    const contractAddress = await contract.getAddress();

    // Sanity-check: the coprocessor is wired up
    await fhevm.assertCoprocessorInitialized(contractAddress, "APlusB");

    // Encrypt two values: 80 and 123
    const inputA = fhevm.createEncryptedInput(contractAddress, alice.address);
    inputA.add8(80);
    const encA = await inputA.encrypt();

    const inputB = fhevm.createEncryptedInput(contractAddress, alice.address);
    inputB.add8(123);
    const encB = await inputB.encrypt();

    // Send them to the contract
    await (await contract.setA(encA.handles[0], encA.inputProof)).wait();
    await (await contract.setB(encB.handles[0], encB.inputProof)).wait();

    // Compute the sum on-chain
    await (await contract.compute()).wait();

    // Read the encrypted result and decrypt it
    const encryptedResult = await contract.result();
    const clearResult = await fhevm.userDecryptEuint(
      FhevmType.euint8,
      encryptedResult,
      contractAddress,
      alice,
    );

    assert.equal(clearResult, 203n); // 80 + 123
  });
});
```

Let's walk through the key moments:

1. **`network.connect()`** gives us both `ethers` (for contract interaction) and
   `fhevm` (for encryption/decryption). This is the v3 way of accessing the
   plugin — in v2, you imported `fhevm` directly from `"hardhat"`.

2. **`createEncryptedInput(contract, user)`** returns a builder. You call
   `.add8()`, `.add32()`, `.addBool()`, etc. to pack values, then `.encrypt()`
   to produce `handles` (opaque references to encrypted data) and an
   `inputProof` (a proof that the encryption is valid).

3. **`userDecryptEuint(type, handle, contract, signer)`** is where the magic
   happens. It asks the mock coprocessor to decrypt the result, checking that
   `alice` actually has permission via the ACL. The result is a plain `bigint`.

Run it:

```bash
npx hardhat compile
node --test "./test/**/*.test.ts"
```

If everything is wired up correctly, you'll see `80 + 123 = 203` pass. That's
your first FHE computation — input values were encrypted, the contract operated
on ciphertext, and you decrypted the result to verify correctness.

## What Just Happened?

Under the hood, the plugin:

1. Intercepted the encrypted input and routed it through the *mock coprocessor*
   — a local simulation of the FHE backend that performs real arithmetic on the
   underlying plaintext values.
2. When the contract called `FHE.add()`, the mock coprocessor computed `80 + 123`
   and stored the result under a new encrypted handle.
3. When you called `userDecryptEuint()`, the plugin checked that `alice` had ACL
   permission, then returned the plaintext.

On a real network, steps 1–2 would involve actual homomorphic encryption (much
slower, but cryptographically secure). The mock lets you develop at full speed
and catch logic errors before paying for real FHE computation.

## Where to Go from Here

Now that you have a working project:

- **[Writing FHEVM Tests](./02-writing-tests.md)** walks through the encryption
  and decryption APIs in detail, with patterns for access control, batch
  operations, and error testing.
- **[Deploying and Running Tests](./03-deploying-and-testing.md)** explains the
  three runtime modes (in-process, local network, testnet) and when to use each.
- **[Writing Custom Tasks](./04-custom-tasks.md)** shows how to build CLI tools
  that encrypt, decrypt, and interact with deployed contracts.
