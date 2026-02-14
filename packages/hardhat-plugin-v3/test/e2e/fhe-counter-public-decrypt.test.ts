import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";
import { ZeroHash } from "ethers";

import { asEncryptedInputBuilder } from "./encrypted-input-builder.ts";
import { createE2EFixtureHardhatRuntimeEnvironment } from "./hre-bootstrap.ts";

type WaitableTransaction = {
  wait(): Promise<unknown>;
};

type FHECounterPublicDecryptContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  increment(inputEuint32: string, inputProof: string): Promise<WaitableTransaction>;
  getCount(): Promise<string>;
};

describe("e2e FHECounterPublicDecrypt", () => {
  it("runs public decrypt flow through the Hardhat v3 runtime using mock decrypt defaults", async () => {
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
        "FHECounterPublicDecrypt",
        alice,
      );
      const contract =
        (await contractFactory.deploy()) as unknown as FHECounterPublicDecryptContract;
      await contract.waitForDeployment();
      const contractAddress = await contract.getAddress();

      const encryptedCountBeforeIncrement = await contract.getCount();
      assert.equal(encryptedCountBeforeIncrement, ZeroHash);

      const encryptedInputBuilder = asEncryptedInputBuilder(
        hardhatRuntimeEnvironment["fhevm"].createEncryptedInput(
          contractAddress,
          alice.address,
        ),
        "add32",
      );
      encryptedInputBuilder.add32(123);
      const encryptedInput = await encryptedInputBuilder.encrypt();
      const encryptedInputHandle = encryptedInput["handles"][0];

      if (encryptedInputHandle === undefined) {
        throw new Error("Expected first encrypted handle for counter increment");
      }

      assert.equal(encryptedInput["inputProof"], ZeroHash);

      const increment = contract["increment"];
      const transaction = await increment(
        encryptedInputHandle,
        encryptedInput["inputProof"],
      );
      await transaction.wait();

      const encryptedCountAfterIncrement = await contract.getCount();
      const clearCountAfterIncrement = await hardhatRuntimeEnvironment[
        "fhevm"
      ].publicDecryptEuint(FhevmType.euint32, encryptedCountAfterIncrement);

      assert.equal(clearCountAfterIncrement, 0n);
    } finally {
      await networkConnection.close();
    }
  });
});
