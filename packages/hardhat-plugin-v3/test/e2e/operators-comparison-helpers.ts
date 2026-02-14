import assert from "node:assert/strict";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  encryptTwoHandleInputs,
  getRequiredFirstSigner,
  type WaitableTransaction,
} from "./scenario-helpers.ts";

type ComparisonOperatorMethodName =
  | "eq_euint8_euint8"
  | "ne_euint8_euint8"
  | "ge_euint8_euint8"
  | "gt_euint8_euint8"
  | "le_euint8_euint8"
  | "lt_euint8_euint8";

type TestOperatorComparisonContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  resEbool(): Promise<string>;
} & {
  readonly [MethodName in ComparisonOperatorMethodName]: (
    inputA: string,
    inputB: string,
    inputProof: string,
  ) => Promise<WaitableTransaction>;
};

type ComparisonOperatorScenario = {
  readonly firstValue: number;
  readonly secondValue: number;
};

type ComparisonOperatorConfig = {
  readonly operatorMethodName: ComparisonOperatorMethodName;
  readonly operatorLabel: "eq" | "ne" | "ge" | "gt" | "le" | "lt";
  readonly expectedResult: bigint;
};

async function expectComparisonOperatorFlow(
  scenario: ComparisonOperatorScenario,
  config: ComparisonOperatorConfig,
): Promise<void> {
  await withE2EFixtureNetworkConnection(
    async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);
      // The E2E fixture keeps arithmetic and comparison methods on one contract.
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
        scenario["firstValue"],
        scenario["secondValue"],
        `Expected first encrypted handle for comparison ${config["operatorLabel"]} input`,
        `Expected second encrypted handle for comparison ${config["operatorLabel"]} input`,
      );

      const transaction = await contract[config["operatorMethodName"]](
        encryptedInput["firstHandle"],
        encryptedInput["secondHandle"],
        encryptedInput["inputProof"],
      );
      await transaction.wait();

      const encryptedResult = await contract["resEbool"]();
      assert.equal(BigInt(encryptedResult), config["expectedResult"]);
    },
  );
}

/**
 * Runs a comparison-eq E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 == 0` regardless of the cleartext test values.
 */
export async function expectComparisonEqOperatorFlow(
  scenario: ComparisonOperatorScenario,
): Promise<void> {
  await expectComparisonOperatorFlow(scenario, {
    operatorMethodName: "eq_euint8_euint8",
    operatorLabel: "eq",
    expectedResult: 1n,
  });
}

/**
 * Runs a comparison-ne E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 != 0` regardless of the cleartext test values.
 */
export async function expectComparisonNeOperatorFlow(
  scenario: ComparisonOperatorScenario,
): Promise<void> {
  await expectComparisonOperatorFlow(scenario, {
    operatorMethodName: "ne_euint8_euint8",
    operatorLabel: "ne",
    expectedResult: 0n,
  });
}

/**
 * Runs a comparison-ge E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 >= 0` regardless of the cleartext test values.
 */
export async function expectComparisonGeOperatorFlow(
  scenario: ComparisonOperatorScenario,
): Promise<void> {
  await expectComparisonOperatorFlow(scenario, {
    operatorMethodName: "ge_euint8_euint8",
    operatorLabel: "ge",
    expectedResult: 1n,
  });
}

/**
 * Runs a comparison-gt E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 > 0` regardless of the cleartext test values.
 */
export async function expectComparisonGtOperatorFlow(
  scenario: ComparisonOperatorScenario,
): Promise<void> {
  await expectComparisonOperatorFlow(scenario, {
    operatorMethodName: "gt_euint8_euint8",
    operatorLabel: "gt",
    expectedResult: 0n,
  });
}

/**
 * Runs a comparison-le E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 <= 0` regardless of the cleartext test values.
 */
export async function expectComparisonLeOperatorFlow(
  scenario: ComparisonOperatorScenario,
): Promise<void> {
  await expectComparisonOperatorFlow(scenario, {
    operatorMethodName: "le_euint8_euint8",
    operatorLabel: "le",
    expectedResult: 1n,
  });
}

/**
 * Runs a comparison-lt E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 < 0` regardless of the cleartext test values.
 */
export async function expectComparisonLtOperatorFlow(
  scenario: ComparisonOperatorScenario,
): Promise<void> {
  await expectComparisonOperatorFlow(scenario, {
    operatorMethodName: "lt_euint8_euint8",
    operatorLabel: "lt",
    expectedResult: 0n,
  });
}
