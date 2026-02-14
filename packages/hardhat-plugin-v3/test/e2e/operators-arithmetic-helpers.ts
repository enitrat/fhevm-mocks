import assert from "node:assert/strict";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  encryptTwoHandleInputs,
  getRequiredFirstSigner,
  type WaitableTransaction,
} from "./scenario-helpers.ts";

type TestOperatorArithmeticContract<OperatorMethodName extends string> = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  resEuint8(): Promise<string>;
} & {
  readonly [MethodName in OperatorMethodName]: (
    inputA: string,
    inputB: string,
    inputProof: string,
  ) => Promise<WaitableTransaction>;
};

type ArithmeticOperatorMethodName =
  | "add_euint8_euint8"
  | "sub_euint8_euint8"
  | "mul_euint8_euint8"
  | "div_euint8_euint8"
  | "rem_euint8_euint8";

/**
 * Runs an arithmetic-operator E2E scenario against the fixture contract and
 * asserts the mock encrypted result value.
 */
export async function expectArithmeticOperatorFlow(
  scenario: {
    readonly operatorMethodName: ArithmeticOperatorMethodName;
    readonly operatorLabel: string;
    readonly firstValue: number;
    readonly secondValue: number;
  },
): Promise<void> {
  await withE2EFixtureNetworkConnection(
    async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);
      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        TestOperatorArithmeticContract<ArithmeticOperatorMethodName>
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
        scenario["firstValue"],
        scenario["secondValue"],
        `Expected first encrypted handle for arithmetic ${scenario["operatorLabel"]} input`,
        `Expected second encrypted handle for arithmetic ${scenario["operatorLabel"]} input`,
      );

      const operatorMethod = contract[scenario["operatorMethodName"]];
      const transaction = await operatorMethod(
        encryptedInput["firstHandle"],
        encryptedInput["secondHandle"],
        encryptedInput["inputProof"],
      );
      await transaction.wait();

      const encryptedResult = await contract["resEuint8"]();
      assert.equal(BigInt(encryptedResult), 0n);
    },
  );
}
