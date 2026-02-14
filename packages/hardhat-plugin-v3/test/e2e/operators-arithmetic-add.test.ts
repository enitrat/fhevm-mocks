import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ZeroHash } from "ethers";

import { asEncryptedInputBuilder } from "./encrypted-input-builder.ts";
import {
  withE2EFixtureNetworkConnection,
} from "./hre-bootstrap.ts";
import {
  getRequiredFirstSigner,
} from "./scenario-helpers.ts";

type WaitableTransaction = {
  wait(): Promise<unknown>;
};

type TestOperatorArithmeticContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  add_euint8_euint8(inputA: string, inputB: string, inputProof: string): Promise<WaitableTransaction>;
  resEuint8(): Promise<string>;
};

describe("e2e TestOperatorArithmetic", () => {
  it("executes one arithmetic add operator flow with encrypted inputs", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);
      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        TestOperatorArithmeticContract
      >("TestOperatorArithmetic", alice);
      const contract = await contractFactory.deploy();
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();
      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
        "TestOperatorArithmetic",
      );

      const encryptedInputBuilder = asEncryptedInputBuilder(
        hardhatRuntimeEnvironment["fhevm"].createEncryptedInput(
          contractAddress,
          alice.address,
        ),
        "add8",
      );
      const add8 = encryptedInputBuilder["add8"];
      add8(80);
      add8(76);

      const encryptedInput = await encryptedInputBuilder.encrypt();
      assert.equal(encryptedInput["inputProof"], ZeroHash);

      const inputA = encryptedInput["handles"][0];
      if (inputA === undefined) {
        throw new Error("Expected first encrypted handle for arithmetic add input");
      }

      const inputB = encryptedInput["handles"][1];
      if (inputB === undefined) {
        throw new Error("Expected second encrypted handle for arithmetic add input");
      }

      const add = contract["add_euint8_euint8"];
      const transaction = await add(inputA, inputB, encryptedInput["inputProof"]);
      await transaction.wait();

      const resEuint8 = contract["resEuint8"];
      const encryptedResult = await resEuint8();
      assert.equal(BigInt(encryptedResult), 0n);
      },
    );
  });
});
