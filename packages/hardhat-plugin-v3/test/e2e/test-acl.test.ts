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
  getRequiredSignerAtIndex,
} from "./scenario-helpers.ts";

type WaitableTransaction = {
  wait(): Promise<unknown>;
};

type TestACLContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  getCount(): Promise<string>;
  increment1(inputEuint32: string, inputProof: string): Promise<WaitableTransaction>;
  increment2(
    userAddress: string,
    inputEuint32: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
};

describe("e2e TestACL", () => {
  it("enforces signer ownership for encrypted input and allows delegated increment", async () => {
    const hardhatRuntimeEnvironment =
      await createE2EFixtureHardhatRuntimeEnvironment();

    await compileE2EFixtureProject(hardhatRuntimeEnvironment);

    const networkConnection = await hardhatRuntimeEnvironment["network"].connect();

    try {
      const alice = await getRequiredFirstSigner(networkConnection);
      const bob = await getRequiredSignerAtIndex(networkConnection, 1);

      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        TestACLContract
      >("TestACL", alice);
      const contract = await contractFactory.deploy();
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();
      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
        "TestACL",
      );

      const encryptedCountBeforeIncrement = await contract.getCount();
      assert.equal(encryptedCountBeforeIncrement, ZeroHash);

      const encryptedInput = await encryptSingleHandleInput(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add32",
        1,
        "Expected first encrypted handle for counter increment",
      );

      const increment1 = contract["increment1"];
      let transaction = await increment1(encryptedInput["handle"], alice.address);
      await transaction.wait();

      const encryptedCountAfterAliceIncrement = await contract.getCount();
      const clearCountAfterAliceIncrement = await hardhatRuntimeEnvironment[
        "fhevm"
      ].userDecryptEuint(
        FhevmType.euint32,
        encryptedCountAfterAliceIncrement,
        contractAddress,
        alice,
      );
      assert.equal(clearCountAfterAliceIncrement, 0n);

      const bobContract = contractFactory.connect(bob).attach(contractAddress);
      const bobIncrement1 = bobContract["increment1"];
      await assert.rejects(
        async () => {
          const unauthorizedTransaction = await bobIncrement1(
            encryptedInput["handle"],
            alice.address,
          );
          await unauthorizedTransaction.wait();
        },
        /InvalidSigner/,
      );

      const bobIncrement2 = bobContract["increment2"];
      transaction = await bobIncrement2(
        alice.address,
        encryptedInput["handle"],
        alice.address,
      );
      await transaction.wait();

      const encryptedCountAfterBobIncrement = await contract.getCount();
      const clearCountAlice = await hardhatRuntimeEnvironment["fhevm"].userDecryptEuint(
        FhevmType.euint32,
        encryptedCountAfterBobIncrement,
        contractAddress,
        alice,
      );
      const clearCountBob = await hardhatRuntimeEnvironment["fhevm"].userDecryptEuint(
        FhevmType.euint32,
        encryptedCountAfterBobIncrement,
        contractAddress,
        bob,
      );

      assert.equal(clearCountAlice, 0n);
      assert.equal(clearCountBob, 0n);
    } finally {
      await networkConnection.close();
    }
  });
});
