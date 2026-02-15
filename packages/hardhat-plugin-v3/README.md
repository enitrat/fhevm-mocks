# FHEVM Hardhat Plugin (v3)

[![NPM Version](https://img.shields.io/npm/v/%40fhevm%2Fhardhat-plugin-v3)](https://www.npmjs.com/package/@fhevm/hardhat-plugin-v3)
[![License](https://img.shields.io/badge/license-BSD--3--Clause--Clear-blue.svg)](https://github.com/zama-ai/fhevm-mocks/blob/main/LICENSE)
[![Hardhat v3](https://img.shields.io/badge/hardhat-v3-fff100?logo=ethereum&logoColor=black)](https://hardhat.org/)

Hardhat v3 plugin for developing and testing FHEVM contracts with the mock
runtime (`connection.fhevm`).

## Peer dependencies

`@fhevm/hardhat-plugin-v3` expects these peer dependencies:

- `@fhevm/mock-utils`
- `@nomicfoundation/hardhat-ethers`
- `ethers`
- `hardhat`

## Installation

```sh
npm install --save-dev @fhevm/hardhat-plugin-v3
```

If your contracts use FHE Solidity types (`euint*`, `externalEuint*`, etc.),
also install `@fhevm/solidity` in your project.

## Hardhat v3 registration

Hardhat v3 uses declarative plugin registration in `defineConfig()`. Import the
plugin object and add it to the `plugins` array.

```ts
import { defineConfig } from "hardhat/config";
import fhevmHardhatPlugin from "@fhevm/hardhat-plugin-v3";

export default defineConfig({
  plugins: [fhevmHardhatPlugin],
  solidity: {
    version: "0.8.28",
  },
});
```

## Quick start: encrypt -> compute -> decrypt (APlusB)

### 1. Contract

Create `contracts/APlusB.sol`:

```solidity
// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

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

  function aplusb() external view returns (euint8) {
    return _aplusb;
  }
}
```

### 2. Test (Node.js test runner)

Create `test/aplusb.test.ts`:

```ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";
import { network } from "hardhat";

type EncryptedInputBuilder = {
  readonly add8: (value: number) => void;
  readonly encrypt: () => Promise<{
    readonly handles: readonly string[];
    readonly inputProof: string;
  }>;
};

describe("APlusB", () => {
  it("runs the full mock FHE flow", async () => {
    const { ethers, fhevm } = await network.connect();
    const signers = await ethers.getSigners();
    const alice = signers[0];
    if (alice === undefined) {
      throw new Error("Expected at least one signer");
    }

    const contract = await ethers.deployContract("APlusB", alice);
    await contract.waitForDeployment();
    const contractAddress = await contract.getAddress();

    await fhevm.assertCoprocessorInitialized(contractAddress, "APlusB");

    const inputA = fhevm.createEncryptedInput(
      contractAddress,
      alice.address,
    ) as EncryptedInputBuilder;
    inputA.add8(80);
    const encryptedInputA = await inputA.encrypt();
    const encryptedA = encryptedInputA["handles"][0];
    if (encryptedA === undefined) {
      throw new Error("Expected encrypted handle for input A");
    }
    let transaction = await contract.setA(encryptedA, encryptedInputA.inputProof);
    await transaction.wait();

    const inputB = fhevm.createEncryptedInput(
      contractAddress,
      alice.address,
    ) as EncryptedInputBuilder;
    inputB.add8(123);
    const encryptedInputB = await inputB.encrypt();
    const encryptedB = encryptedInputB["handles"][0];
    if (encryptedB === undefined) {
      throw new Error("Expected encrypted handle for input B");
    }
    transaction = await contract.setB(encryptedB, encryptedInputB.inputProof);
    await transaction.wait();

    transaction = await contract.computeAPlusB();
    await transaction.wait();

    const encryptedAPlusB = await contract.aplusb();
    const clearAPlusB = await fhevm.userDecryptEuint(
      FhevmType.euint8,
      encryptedAPlusB,
      contractAddress,
      alice,
    );

    assert.equal(clearAPlusB, 203n);
  });
});
```

Run it:

```sh
npx hardhat compile
node --test "./test/**/*.test.ts"
```

## Plugin runtime API

The plugin injects `fhevm` helpers into Hardhat runtime/network connections:

- encrypted input builder (`createEncryptedInput`)
- runtime checks (`assertCoprocessorInitialized`, `getRelayerMetadata`, ...)
- decrypt helpers (`userDecryptEuint`, `publicDecryptEuint`, ...)

The plugin also registers the `fhevm` scope tasks:

- `hardhat fhevm setup`
- `hardhat fhevm install-solidity`
- `hardhat fhevm user-decrypt`
- `hardhat fhevm public-decrypt`
- `hardhat fhevm check-fhevm-compatibility`
- `hardhat fhevm resolve-fhevm-config`

## Additional documentation

- FHEVM docs: <https://docs.zama.ai/>
- Solidity guides: <https://docs.zama.ai/protocol/solidity-guides/getting-started/quick-start-tutorial>
- FHEVM examples: <https://docs.zama.ai/protocol/examples>
