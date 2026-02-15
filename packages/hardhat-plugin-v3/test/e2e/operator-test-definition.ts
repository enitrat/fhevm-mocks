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

type UnaryEuintOperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
  readonly expectedResult: bigint;
};

type UnaryEuintOperatorScenarioRunner = (
  params: UnaryEuintOperatorScenarioParams,
) => Promise<void>;

type UnaryEuintOperatorE2ETestDefinition = {
  readonly suiteName: string;
  readonly testName: string;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
  readonly expectedResult: bigint;
  readonly runScenario: UnaryEuintOperatorScenarioRunner;
};

type SelectEuintOperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
  readonly expectedResult: bigint;
};

type SelectEuintOperatorScenarioRunner = (
  params: SelectEuintOperatorScenarioParams,
) => Promise<void>;

type SelectEuintOperatorE2ETestDefinition = {
  readonly suiteName: string;
  readonly testName: string;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
  readonly expectedResult: bigint;
  readonly runScenario: SelectEuintOperatorScenarioRunner;
};

type E2EOperatorFixtureContext = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
};

type E2EOperatorTestDefinition<ScenarioParams> = {
  readonly suiteName: string;
  readonly testName: string;
  readonly runScenario: (params: ScenarioParams) => Promise<void>;
  readonly createScenarioParams: (
    fixtureContext: E2EOperatorFixtureContext,
  ) => ScenarioParams;
};

function defineOperatorE2ETest<ScenarioParams>(
  definition: E2EOperatorTestDefinition<ScenarioParams>,
): void {
  const {
    suiteName,
    testName,
    runScenario,
    createScenarioParams,
  } = definition;

  describe(suiteName, () => {
    it(testName, async () => {
      await withE2EFixtureNetworkConnection(
        async (fixtureContext) => {
          await runScenario(createScenarioParams(fixtureContext));
        },
      );
    });
  });
}

export function defineBinaryOperatorE2ETest<ExpectedResult>(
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

  defineOperatorE2ETest({
    suiteName,
    testName,
    runScenario,
    createScenarioParams: ({ hardhatRuntimeEnvironment, networkConnection }) => ({
      hardhatRuntimeEnvironment,
      networkConnection,
      contractName,
      operatorMethodName,
      leftOperand,
      rightOperand,
      expectedResult,
    }),
  });
}

export function defineUnaryEuintOperatorE2ETest(
  definition: UnaryEuintOperatorE2ETestDefinition,
): void {
  const {
    suiteName,
    testName,
    contractName,
    operatorMethodName,
    operand,
    expectedResult,
    runScenario,
  } = definition;

  defineOperatorE2ETest({
    suiteName,
    testName,
    runScenario,
    createScenarioParams: ({ hardhatRuntimeEnvironment, networkConnection }) => ({
      hardhatRuntimeEnvironment,
      networkConnection,
      contractName,
      operatorMethodName,
      operand,
      expectedResult,
    }),
  });
}

export function defineSelectEuintOperatorE2ETest(
  definition: SelectEuintOperatorE2ETestDefinition,
): void {
  const {
    suiteName,
    testName,
    contractName,
    operatorMethodName,
    controlOperand,
    ifTrueOperand,
    ifFalseOperand,
    expectedResult,
    runScenario,
  } = definition;

  defineOperatorE2ETest({
    suiteName,
    testName,
    runScenario,
    createScenarioParams: ({ hardhatRuntimeEnvironment, networkConnection }) => ({
      hardhatRuntimeEnvironment,
      networkConnection,
      contractName,
      operatorMethodName,
      controlOperand,
      ifTrueOperand,
      ifFalseOperand,
      expectedResult,
    }),
  });
}
