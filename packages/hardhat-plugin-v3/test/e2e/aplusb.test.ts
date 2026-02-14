import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";
import { ZeroHash } from "ethers";

import { createE2EFixtureHardhatRuntimeEnvironment } from "./hre-bootstrap.ts";

type EncryptedInputResult = {
  readonly handles: readonly string[];
  readonly inputProof: string;
};

type Uint8EncryptedInputBuilder = {
  add8(value: number): void;
  encrypt(): Promise<EncryptedInputResult>;
};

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

function asUint8EncryptedInputBuilder(value: unknown): Uint8EncryptedInputBuilder {
  assert.equal(typeof value, "object");
  assert.notEqual(value, null);

  const builder = value as Partial<Uint8EncryptedInputBuilder>;
  const add8 = builder["add8"];
  const encrypt = builder["encrypt"];

  if (typeof add8 !== "function") {
    throw new Error("Expected encrypted input builder to expose add8");
  }
  if (typeof encrypt !== "function") {
    throw new Error("Expected encrypted input builder to expose encrypt");
  }

  return {
    add8,
    encrypt,
  };
}

describe("e2e AplusB", () => {
  it("runs encrypt -> compute -> decrypt through the Hardhat v3 runtime using mock decrypt defaults", async () => {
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
      const contractFactory =
        await networkConnection["ethers"].getContractFactory("APlusB", alice);
      const contract = (await contractFactory.deploy()) as unknown as APlusBContract;
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();

      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
        "APlusB",
      );

      const encryptedInputABuilder = asUint8EncryptedInputBuilder(
        hardhatRuntimeEnvironment["fhevm"].createEncryptedInput(
          contractAddress,
          alice.address,
        ),
      );
      encryptedInputABuilder.add8(80);
      const encryptedInputA = await encryptedInputABuilder.encrypt();
      const encryptedA = encryptedInputA["handles"][0];

      if (encryptedA === undefined) {
        throw new Error("Expected first encrypted handle for A input");
      }
      assert.equal(encryptedInputA["inputProof"], ZeroHash);

      const setA = contract["setA"];
      let transaction = await setA(encryptedA, encryptedInputA.inputProof);
      await transaction.wait();

      const encryptedInputBBuilder = asUint8EncryptedInputBuilder(
        hardhatRuntimeEnvironment["fhevm"].createEncryptedInput(
          contractAddress,
          alice.address,
        ),
      );
      encryptedInputBBuilder.add8(123);
      const encryptedInputB = await encryptedInputBBuilder.encrypt();
      const encryptedB = encryptedInputB["handles"][0];

      if (encryptedB === undefined) {
        throw new Error("Expected first encrypted handle for B input");
      }
      assert.equal(encryptedInputB["inputProof"], ZeroHash);

      const setB = contract["setB"];
      transaction = await setB(encryptedB, encryptedInputB.inputProof);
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
