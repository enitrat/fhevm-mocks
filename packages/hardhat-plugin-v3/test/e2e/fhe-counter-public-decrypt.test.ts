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
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

type FHECounterPublicDecryptContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  increment(inputEuint32: string, inputProof: string): Promise<WaitableTransaction>;
  getCount(): Promise<string>;
};

describe("e2e FHECounterPublicDecrypt", () => {
  it("runs public decrypt flow through the Hardhat v3 runtime using mock decrypt defaults", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);

      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        FHECounterPublicDecryptContract
      >("FHECounterPublicDecrypt", alice);
      const { contract, contractAddress } = await deployInitializedE2EContract(
        hardhatRuntimeEnvironment,
        contractFactory,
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
      await waitForWaitableTransaction(
        increment(
          encryptedInput["handle"],
          encryptedInput["inputProof"],
        ),
      );

      const encryptedCountAfterIncrement = await contract.getCount();
      const clearCountAfterIncrement = await hardhatRuntimeEnvironment[
        "fhevm"
      ].publicDecryptEuint(FhevmType.euint32, encryptedCountAfterIncrement);

      assert.equal(clearCountAfterIncrement, 0n);
      },
    );
  });
});
