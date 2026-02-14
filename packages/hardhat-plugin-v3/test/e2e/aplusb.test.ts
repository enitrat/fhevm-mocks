import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";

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

type APlusBContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  setA(inputA: string, inputProof: string): Promise<WaitableTransaction>;
  setB(inputB: string, inputProof: string): Promise<WaitableTransaction>;
  computeAPlusB(): Promise<WaitableTransaction>;
  aplusb(): Promise<string>;
};

describe("e2e AplusB", () => {
  it("runs encrypt -> compute -> decrypt through the Hardhat v3 runtime using mock decrypt defaults", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);
      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        APlusBContract
      >("APlusB", alice);
      const { contract, contractAddress } = await deployInitializedE2EContract(
        hardhatRuntimeEnvironment,
        contractFactory,
        "APlusB",
      );

      const encryptedInputA = await encryptSingleHandleInput(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add8",
        80,
        "Expected first encrypted handle for A input",
      );

      const setA = contract["setA"];
      await waitForWaitableTransaction(
        setA(encryptedInputA["handle"], encryptedInputA.inputProof),
      );

      const encryptedInputB = await encryptSingleHandleInput(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add8",
        123,
        "Expected first encrypted handle for B input",
      );

      const setB = contract["setB"];
      await waitForWaitableTransaction(
        setB(encryptedInputB["handle"], encryptedInputB.inputProof),
      );

      const computeAPlusB = contract["computeAPlusB"];
      await waitForWaitableTransaction(computeAPlusB());

      const aplusb = contract["aplusb"];
      const encryptedAPlusB = await aplusb();
      const clearAPlusB = await hardhatRuntimeEnvironment["fhevm"].userDecryptEuint(
        FhevmType.euint8,
        encryptedAPlusB,
        contractAddress,
        alice,
      );

      assert.equal(clearAPlusB, 0n);
      },
    );
  });
});
