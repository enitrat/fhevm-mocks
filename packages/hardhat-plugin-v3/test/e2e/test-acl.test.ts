import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";
import { ZeroHash } from "ethers";

import {
  withE2EFixtureNetworkConnection,
} from "./hre-bootstrap.ts";
import {
  deployInitializedE2EContract,
  encryptSingleHandleInput,
  getRequiredFirstSigner,
  getRequiredSignerAtIndex,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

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
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);
      const bob = await getRequiredSignerAtIndex(networkConnection, 1);

      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        TestACLContract
      >("TestACL", alice);
      const { contract, contractAddress } = await deployInitializedE2EContract(
        hardhatRuntimeEnvironment,
        contractFactory,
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
      await waitForWaitableTransaction(
        increment1(encryptedInput["handle"], alice.address),
      );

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
          await waitForWaitableTransaction(
            bobIncrement1(
              encryptedInput["handle"],
              alice.address,
            ),
          );
        },
        /InvalidSigner/,
      );

      const bobIncrement2 = bobContract["increment2"];
      await waitForWaitableTransaction(
        bobIncrement2(
          alice.address,
          encryptedInput["handle"],
          alice.address,
        ),
      );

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
      },
    );
  });
});
