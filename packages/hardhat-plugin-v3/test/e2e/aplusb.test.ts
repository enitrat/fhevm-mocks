import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";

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
    const hardhatRuntimeEnvironment =
      await createE2EFixtureHardhatRuntimeEnvironment();

    await compileE2EFixtureProject(hardhatRuntimeEnvironment);

    const networkConnection = await hardhatRuntimeEnvironment["network"].connect();

    try {
      const alice = await getRequiredFirstSigner(networkConnection);
      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        APlusBContract
      >("APlusB", alice);
      const contract = await contractFactory.deploy();
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();

      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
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
      let transaction = await setA(encryptedInputA["handle"], encryptedInputA.inputProof);
      await transaction.wait();

      const encryptedInputB = await encryptSingleHandleInput(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add8",
        123,
        "Expected first encrypted handle for B input",
      );

      const setB = contract["setB"];
      transaction = await setB(encryptedInputB["handle"], encryptedInputB.inputProof);
      await transaction.wait();

      const computeAPlusB = contract["computeAPlusB"];
      transaction = await computeAPlusB();
      await transaction.wait();

      const aplusb = contract["aplusb"];
      const encryptedAPlusB = await aplusb();
      const clearAPlusB = await hardhatRuntimeEnvironment["fhevm"].userDecryptEuint(
        FhevmType.euint8,
        encryptedAPlusB,
        contractAddress,
        alice,
      );

      assert.equal(clearAPlusB, 0n);
    } finally {
      await networkConnection.close();
    }
  });
});
