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

    await compileE2EFixtureProject(hardhatRuntimeEnvironment);

    const networkConnection = await hardhatRuntimeEnvironment["network"].connect();

    try {
      const alice = await getRequiredFirstSigner(networkConnection);

      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        FHECounterUserDecryptContract
      >("FHECounterUserDecrypt", alice);
      const contract = await contractFactory.deploy();
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();
      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
        "FHECounterUserDecrypt",
      );

      const encryptedInputOne = await encryptSingleHandleInput(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add32",
        1,
        "Expected first encrypted handle for first counter increment",
      );
      const encryptedInputTwo = await encryptSingleHandleInput(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add32",
        2,
        "Expected first encrypted handle for second counter increment",
      );

      const increment = contract["increment"];
      let transaction = await increment(
        encryptedInputOne["handle"],
        encryptedInputOne["inputProof"],
      );
      await transaction.wait();

      const encryptedCountAfterIncrementOne = await contract.getCount();

      transaction = await increment(
        encryptedInputTwo["handle"],
        encryptedInputTwo["inputProof"],
      );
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
