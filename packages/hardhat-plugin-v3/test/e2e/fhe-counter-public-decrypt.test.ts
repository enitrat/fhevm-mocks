import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";
import { ZeroHash } from "ethers";

import {
  compileE2EFixtureProject,
  createE2EFixtureHardhatRuntimeEnvironment,
} from "./hre-bootstrap.ts";
import {
  encryptSingleHandleInput,
  getRequiredFirstSigner,
} from "./scenario-helpers.ts";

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

    await compileE2EFixtureProject(hardhatRuntimeEnvironment);

    const networkConnection = await hardhatRuntimeEnvironment["network"].connect();

    try {
      const alice = await getRequiredFirstSigner(networkConnection);

      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        FHECounterPublicDecryptContract
      >("FHECounterPublicDecrypt", alice);
      const contract = await contractFactory.deploy();
      await contract.waitForDeployment();
      const contractAddress = await contract.getAddress();

      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
        "FHECounterPublicDecrypt",
      );

      const encryptedCountBeforeIncrement = await contract.getCount();
      assert.equal(encryptedCountBeforeIncrement, ZeroHash);

      const encryptedInput = await encryptSingleHandleInput(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add32",
        123,
        "Expected first encrypted handle for counter increment",
      );

      const increment = contract["increment"];
      const transaction = await increment(
        encryptedInput["handle"],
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
