import { describe, it } from "node:test";

import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import type { E2EFixtureNetworkConnection } from "./hre-bootstrap.ts";

type BinaryOperatorScenarioParams<ExpectedResult> = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: ExpectedResult;
};

type BinaryOperatorScenarioRunner<ExpectedResult> = (
  params: BinaryOperatorScenarioParams<ExpectedResult>,
) => Promise<void>;

type BinaryOperatorE2ETestDefinition<ExpectedResult> = {
  readonly suiteName: string;
  readonly testName: string;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: ExpectedResult;
  readonly runScenario: BinaryOperatorScenarioRunner<ExpectedResult>;
};

function defineBinaryOperatorE2ETest<ExpectedResult>(
  definition: BinaryOperatorE2ETestDefinition<ExpectedResult>,
): void {
  const {
    suiteName,
    testName,
    contractName,
    operatorMethodName,
    leftOperand,
    rightOperand,
    expectedResult,
    runScenario,
  } = definition;

  describe(suiteName, () => {
    it(testName, async () => {
      await withE2EFixtureNetworkConnection(
        async ({ hardhatRuntimeEnvironment, networkConnection }) => {
          await runScenario({
            hardhatRuntimeEnvironment,
            networkConnection,
            contractName,
            operatorMethodName,
            leftOperand,
            rightOperand,
            expectedResult,
          });
        },
      );
    });
  });
}

/**
 * Registers an E2E test case for a binary `euint8 -> euint8` operator.
 */
export function defineBinaryEuint8OperatorE2ETest(
  definition: BinaryOperatorE2ETestDefinition<bigint>,
): void {
  defineBinaryOperatorE2ETest(definition);
}

/**
 * Registers an E2E test case for a binary `euint32 -> euint32` operator.
 */
export function defineBinaryEuint32OperatorE2ETest(
  definition: BinaryOperatorE2ETestDefinition<bigint>,
): void {
  defineBinaryOperatorE2ETest(definition);
}

/**
 * Registers an E2E test case for a binary `euint8 -> ebool` operator.
 */
export function defineBinaryEboolOperatorE2ETest(
  definition: BinaryOperatorE2ETestDefinition<boolean>,
): void {
  defineBinaryOperatorE2ETest(definition);
}

/**
 * Registers an E2E test case for a binary `euint32 -> ebool` operator.
 */
export function defineBinaryEboolFromEuint32OperatorE2ETest(
  definition: BinaryOperatorE2ETestDefinition<boolean>,
): void {
  defineBinaryOperatorE2ETest(definition);
}
