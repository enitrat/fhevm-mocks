import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  encryptTwoHandleInputs,
  getRequiredFirstSigner,
  type WaitableTransaction,
} from "./scenario-helpers.ts";

type TestOperatorArithmeticContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  div_euint8_euint8(inputA: string, inputB: string, inputProof: string): Promise<WaitableTransaction>;
  resEuint8(): Promise<string>;
};

describe("e2e TestOperatorArithmetic", () => {
  it("executes one arithmetic div operator flow with encrypted inputs", async () => {
    await withE2EFixtureNetworkConnection(async ({ hardhatRuntimeEnvironment, networkConnection }) => {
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

      const encryptedInput = await encryptTwoHandleInputs(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add8",
        27,
        31,
        "Expected first encrypted handle for arithmetic div input",
        "Expected second encrypted handle for arithmetic div input",
      );

      const div = contract["div_euint8_euint8"];
      const transaction = await div(
        encryptedInput["firstHandle"],
        encryptedInput["secondHandle"],
        encryptedInput["inputProof"],
      );
      await transaction.wait();

      const resEuint8 = contract["resEuint8"];
      const encryptedResult = await resEuint8();
      assert.equal(BigInt(encryptedResult), 0n);
    });
  });
});
