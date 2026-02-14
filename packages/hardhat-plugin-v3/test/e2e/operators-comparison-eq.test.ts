import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  encryptTwoHandleInputs,
  getRequiredFirstSigner,
  type WaitableTransaction,
} from "./scenario-helpers.ts";

type TestOperatorComparisonContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  resEbool(): Promise<string>;
  eq_euint8_euint8(
    inputA: string,
    inputB: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
};

describe("e2e TestOperatorArithmetic", () => {
  it("executes one comparison eq operator flow with encrypted inputs", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const alice = await getRequiredFirstSigner(networkConnection);
        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          TestOperatorComparisonContract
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
          221,
          221,
          "Expected first encrypted handle for comparison eq input",
          "Expected second encrypted handle for comparison eq input",
        );

        const transaction = await contract["eq_euint8_euint8"](
          encryptedInput["firstHandle"],
          encryptedInput["secondHandle"],
          encryptedInput["inputProof"],
        );
        await transaction.wait();

        const encryptedResult = await contract["resEbool"]();
        assert.equal(BigInt(encryptedResult), 1n);
      },
    );
  });
});
