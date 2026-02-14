import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";
import { ZeroHash } from "ethers";

import { asEncryptedInputBuilder } from "./encrypted-input-builder.ts";
import { createE2EFixtureHardhatRuntimeEnvironment } from "./hre-bootstrap.ts";

type WaitableTransaction = {
  wait(): Promise<unknown>;
};

type FHECounterUserDecryptContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  increment(inputEuint32: string, inputProof: string): Promise<WaitableTransaction>;
  getCount(): Promise<string>;
};

describe("e2e FHECounterUserDecrypt", () => {
  it("runs user decrypt flow through the Hardhat v3 runtime using mock decrypt defaults", async () => {
    const hardhatRuntimeEnvironment =
      await createE2EFixtureHardhatRuntimeEnvironment();

    await hardhatRuntimeEnvironment["tasks"].getTask("compile").run();

    const networkConnection = await hardhatRuntimeEnvironment["network"].connect();

    try {
      const signers = await networkConnection["ethers"].getSigners();
      const alice = signers[0];

      if (alice === undefined) {
        throw new Error("Expected at least one signer from network connection");
      }

      const contractFactory = await networkConnection["ethers"].getContractFactory(
        "FHECounterUserDecrypt",
        alice,
      );
      const contract =
        (await contractFactory.deploy()) as unknown as FHECounterUserDecryptContract;
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();
      const encryptedInputBuilder = asEncryptedInputBuilder(
        hardhatRuntimeEnvironment["fhevm"].createEncryptedInput(
          contractAddress,
          alice.address,
        ),
        "add32",
      );
      encryptedInputBuilder.add32(1);

      const encryptedInput = await encryptedInputBuilder.encrypt();
      const encryptedOne = encryptedInput["handles"][0];
      if (encryptedOne === undefined) {
        throw new Error("Expected first encrypted handle for counter increment");
      }

      assert.equal(encryptedInput["inputProof"], ZeroHash);

      const increment = contract["increment"];
      let transaction = await increment(encryptedOne, encryptedInput["inputProof"]);
      await transaction.wait();

      const encryptedCountAfterIncrementOne = await contract.getCount();

      transaction = await increment(encryptedOne, encryptedInput["inputProof"]);
      await transaction.wait();

      const encryptedCountAfterIncrementTwo = await contract.getCount();

      const clearCountAfterIncrementOne = await hardhatRuntimeEnvironment[
        "fhevm"
      ].userDecryptEuint(
        FhevmType.euint32,
        encryptedCountAfterIncrementOne,
        contractAddress,
        alice,
      );
      const clearCountAfterIncrementTwo = await hardhatRuntimeEnvironment[
        "fhevm"
      ].userDecryptEuint(
        FhevmType.euint32,
        encryptedCountAfterIncrementTwo,
        contractAddress,
        alice,
      );

      const keyPair = hardhatRuntimeEnvironment["fhevm"].generateKeypair();
      const decryptedResults = await hardhatRuntimeEnvironment["fhevm"].userDecrypt(
        [
          {
            handle: encryptedCountAfterIncrementOne,
            contractAddress,
          },
          {
            handle: encryptedCountAfterIncrementTwo,
            contractAddress,
          },
        ],
        keyPair["privateKey"],
        keyPair["publicKey"],
        ZeroHash,
        [contractAddress],
        alice.address,
        Date.now().toString(),
        365,
      );

      assert.equal(clearCountAfterIncrementOne, 0n);
      assert.equal(clearCountAfterIncrementTwo, 0n);
      assert.deepEqual(decryptedResults, {});
    } finally {
      await networkConnection.close();
    }
  });
});
