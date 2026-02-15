<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/zama-ai/fhevm/main/docs/.gitbook/assets/fhevm-header-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/zama-ai/fhevm/main/docs/.gitbook/assets/fhevm-header-light.png">
  <img src="https://raw.githubusercontent.com/zama-ai/fhevm/main/docs/.gitbook/assets/fhevm-header-light.png" width="600" alt="FHEVM">
</picture>
</p>

<hr/>

<p align="center">
  <a href="https://github.com/zama-ai/fhevm/blob/main/fhevm-whitepaper.pdf">📃 Read white paper</a> | <a href="https://docs.zama.ai/"> 📒 Documentation</a> | <a href="https://zama.ai/community"> 💛 Community support</a> | <a href="https://github.com/zama-ai/awesome-zama"> 📚 FHE resources by Zama</a>
</p>

<p align="center">
  <a href="https://github.com/zama-ai/fhevm-mocks/releases">
    <img src="https://img.shields.io/github/v/release/zama-ai/fhevm-mocks?style=flat-square"></a>
  <a href="https://github.com/zama-ai/fhevm-mocks/blob/main/LICENSE">
    <!-- markdown-link-check-disable-next-line -->
    <img src="https://img.shields.io/badge/License-BSD--3--Clause--Clear-%23ffb243?style=flat-square"></a>
  <a href="https://github.com/zama-ai/bounty-program">
    <!-- markdown-link-check-disable-next-line -->
    <img src="https://img.shields.io/badge/Contribute-Zama%20Bounty%20Program-%23ffd208?style=flat-square"></a>
  <a href="https://slsa.dev"><img alt="SLSA 3" src="https://slsa.dev/images/gh-badge-level3.svg" /></a>
</p>

## About

Develop and test [FHEVM](https://docs.zama.ai/protocol) smart contracts locally without a live FHE network. This monorepo provides a mock runtime that faithfully simulates encrypted computation, so your contracts behave identically in tests and on mainnet.

### Packages

| Package | Description |
|---------|-------------|
| [`@fhevm/hardhat-plugin`](./packages/hardhat-plugin) | Hardhat **v2** plugin — compile, deploy, and test FHEVM contracts with the mock runtime |
| [`@fhevm/hardhat-plugin-v3`](./packages/hardhat-plugin-v3) | Hardhat **v3** plugin — same capabilities, built on the v3 declarative plugin API |
| [`@fhevm/mock-utils`](./packages/mock-utils) | Shared mock engine — coprocessor simulation, encrypted input generation, cleartext resolution |

> **Which plugin should I use?** If you're on Hardhat v2 (the current stable release), use `@fhevm/hardhat-plugin`. If you're on the Hardhat v3 preview, use `@fhevm/hardhat-plugin-v3`. Both expose the same `hre.fhevm` API.

## Quick Start

This walkthrough builds a contract that adds two encrypted integers and decrypts the result. It uses Hardhat v2 — the v3 plugin works the same way (see [v3 differences](#hardhat-v3) below).

### 1. Install

```sh
npm install --save-dev @fhevm/hardhat-plugin @fhevm/mock-utils
```

Peer dependencies (install if not already present):

```sh
npm install --save-dev hardhat ethers @nomicfoundation/hardhat-ethers @nomicfoundation/hardhat-chai-matchers chai@^4.2.0
```

### 2. Configure Hardhat

```ts
// hardhat.config.ts
import "@fhevm/hardhat-plugin";
import "@nomicfoundation/hardhat-chai-matchers";
import "@nomicfoundation/hardhat-ethers";
import { HardhatUserConfig } from "hardhat/config";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      evmVersion: "cancun", // required by FHEVM
    },
  },
};

export default config;
```

### 3. Write the contract

```solidity
// contracts/APlusB.sol
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint8, externalEuint8 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract APlusB is ZamaEthereumConfig {
    euint8 private _a;
    euint8 private _b;
    euint8 private _aplusb;

    function setA(externalEuint8 inputA, bytes calldata inputProof) external {
        _a = FHE.fromExternal(inputA, inputProof);
        FHE.allowThis(_a);
    }

    function setB(externalEuint8 inputB, bytes calldata inputProof) external {
        _b = FHE.fromExternal(inputB, inputProof);
        FHE.allowThis(_b);
    }

    function computeAPlusB() external {
        _aplusb = FHE.add(_a, _b);
        FHE.allowThis(_aplusb);
        FHE.allow(_aplusb, msg.sender);
    }

    function aplusb() public view returns (euint8) {
        return _aplusb;
    }
}
```

Key points:

- `FHE.fromExternal()` validates and converts an encrypted input into an internal FHE type.
- `FHE.allowThis()` grants the contract permission to operate on the ciphertext in future calls.
- `FHE.allow(value, address)` grants an external address permission to decrypt the value.

### 4. Encrypt inputs, compute, and decrypt

```ts
// test/APlusB.ts
import { FhevmType } from "@fhevm/hardhat-plugin";
import { expect } from "chai";
import * as hre from "hardhat";

describe("APlusB", function () {
  it("adds 80 + 123 under encryption and decrypts to 203", async function () {
    const [alice] = await hre.ethers.getSigners();

    // Deploy
    const factory = await hre.ethers.getContractFactory("APlusB");
    const contract = await factory.connect(alice).deploy();
    await contract.waitForDeployment();
    const contractAddress = await contract.getAddress();

    // Verify the coprocessor is wired up
    await hre.fhevm.assertCoprocessorInitialized(contract, "APlusB");

    // Encrypt and submit value A = 80
    const inputA = hre.fhevm.createEncryptedInput(contractAddress, alice.address);
    inputA.add8(80);
    const encA = await inputA.encrypt();
    await (await contract.setA(encA.handles[0], encA.inputProof)).wait();

    // Encrypt and submit value B = 123
    const inputB = hre.fhevm.createEncryptedInput(contractAddress, alice.address);
    inputB.add8(123);
    const encB = await inputB.encrypt();
    await (await contract.setB(encB.handles[0], encB.inputProof)).wait();

    // Compute A + B on-chain (fully encrypted)
    await (await contract.computeAPlusB()).wait();

    // Read the encrypted result handle
    const encryptedResult = await contract.aplusb();

    // Decrypt and verify
    const result = await hre.fhevm.userDecryptEuint(
      FhevmType.euint8,
      encryptedResult,
      contractAddress,
      alice,
    );

    expect(result).to.eq(203n);
  });
});
```

Run with:

```sh
npx hardhat compile
npx hardhat test
```

## Core Concepts

### The encrypt → compute → decrypt pattern

Every FHEVM interaction follows the same three steps:

```
1. ENCRYPT   — Build an encrypted input on the client and submit it to the contract
2. COMPUTE   — The contract performs FHE operations on encrypted values (add, mul, eq, …)
3. DECRYPT   — Read the encrypted result handle and decrypt it back to a cleartext value
```

The mock runtime executes this same flow using plaintext arithmetic under the hood, so your tests verify real logic while running instantly on a local node.

### Encrypted input builder

```ts
const input = hre.fhevm.createEncryptedInput(contractAddress, userAddress);
input.add8(42);        // euint8
input.add32(100000);   // euint32
input.addBool(true);   // ebool
const { handles, inputProof } = await input.encrypt();
// handles[0] → first value, handles[1] → second value, etc.
// inputProof → submit alongside handles to the contract
```

Available methods: `addBool`, `add8`, `add16`, `add32`, `add64`, `add128`, `add256`, `addAddress`.

### Decryption

**User-scoped** (requires the caller to have been granted access via `FHE.allow`):

```ts
const value = await hre.fhevm.userDecryptEuint(FhevmType.euint32, handle, contractAddress, signer);
const flag  = await hre.fhevm.userDecryptEbool(handle, contractAddress, signer);
const addr  = await hre.fhevm.userDecryptEaddress(handle, contractAddress, signer);
```

**Public** (for values marked with `FHE.makePubliclyDecryptable`):

```ts
const value = await hre.fhevm.publicDecryptEuint(FhevmType.euint32, handle);
const flag  = await hre.fhevm.publicDecryptEbool(handle);
```

### Access control (ACL)

FHEVM enforces that only authorized parties can operate on or decrypt ciphertexts:

```solidity
FHE.allowThis(value);           // Let this contract use `value` in future calls
FHE.allow(value, msg.sender);   // Let the caller decrypt `value`
FHE.makePubliclyDecryptable(v); // Anyone can decrypt `v`
```

If access is not granted, operations on the ciphertext will revert with `FHESenderNotAllowed`.

### Supported FHE operations

| Category | Operations |
|----------|-----------|
| Arithmetic | `add`, `sub`, `mul`, `div`, `rem` |
| Comparison | `eq`, `ne`, `ge`, `gt`, `le`, `lt` |
| Bitwise | `and`, `or`, `xor`, `shl`, `shr` |
| Special | `min`, `max`, `neg`, `not`, `select` |
| Random | `randEbool`, `randEuint8`, …, `randEuint256` (+ bounded variants) |

All operations work on `euint8`, `euint16`, `euint32`, `euint64`, `euint128`, `euint256`, and `ebool` (where applicable).

## Hardhat v3

The v3 plugin provides the same `hre.fhevm` API. The only differences are in setup:

```ts
// hardhat.config.ts (v3)
import hardhatFhevmPlugin from "@fhevm/hardhat-plugin-v3";

const config: HardhatUserConfig = {
  plugins: [hardhatFhevmPlugin],
  solidity: {
    version: "0.8.28",
    settings: { evmVersion: "cancun" },
  },
};

export default config;
```

```sh
npm install --save-dev @fhevm/hardhat-plugin-v3 @fhevm/mock-utils @nomicfoundation/hardhat-ethers ethers hardhat
```

Your contract code and `hre.fhevm` usage remain unchanged.

## CLI Tasks

Both plugins register CLI tasks under the `fhevm` namespace:

```sh
npx hardhat fhevm public-decrypt --type euint32 --handle 0x...
npx hardhat fhevm user-decrypt --type euint8 --handle 0x... --contract 0x... --user 0x...
npx hardhat fhevm check-fhevm-compatibility --address 0x...
```

## What is FHEVM?

FHEVM enables **confidential smart contracts** on the EVM using Fully Homomorphic Encryption (FHE). Contract state and computations remain encrypted end-to-end — only authorized parties can decrypt results.

For more information, see the [FHEVM Official Documentation](https://docs.zama.ai/protocol).

## License

This software is distributed under the **BSD-3-Clause-Clear** license. Read [LICENSE](LICENSE) for details.

## Support

<a target="_blank" href="https://community.zama.ai">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://github.com/zama-ai/fhevm-solidity/assets/157474013/e249e1a8-d724-478c-afa8-e4fe01c1a0fd">
  <source media="(prefers-color-scheme: light)" srcset="https://github.com/zama-ai/fhevm-solidity/assets/157474013/a72200cc-d93e-44c7-81a8-557901d8798d">
  <img src="https://github.com/zama-ai/fhevm-solidity/assets/157474013/a72200cc-d93e-44c7-81a8-557901d8798d" alt="Support">
</picture>
</a>

<p align="right">
  <a href="#about"> ↑ Back to top </a>
</p>
