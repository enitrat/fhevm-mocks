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

type UnaryEuint8OperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
  readonly expectedResult: bigint;
};

type UnaryEuint8OperatorScenarioRunner = (
  params: UnaryEuint8OperatorScenarioParams,
) => Promise<void>;

type UnaryEuint8OperatorE2ETestDefinition = {
  readonly suiteName: string;
  readonly testName: string;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
  readonly expectedResult: bigint;
  readonly runScenario: UnaryEuint8OperatorScenarioRunner;
};

type SelectEuint8OperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
  readonly expectedResult: bigint;
};

type SelectEuint8OperatorScenarioRunner = (
  params: SelectEuint8OperatorScenarioParams,
) => Promise<void>;

type SelectEuint8OperatorE2ETestDefinition = {
  readonly suiteName: string;
  readonly testName: string;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
  readonly expectedResult: bigint;
  readonly runScenario: SelectEuint8OperatorScenarioRunner;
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

function defineUnaryEuint8OperatorE2ETestInternal(
  definition: UnaryEuint8OperatorE2ETestDefinition,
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

function defineSelectEuint8OperatorE2ETestInternal(
  definition: SelectEuint8OperatorE2ETestDefinition,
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

/**
 * Registers an E2E test case for a unary `euint8 -> euint8` operator.
 */
export function defineUnaryEuint8OperatorE2ETest(
  definition: UnaryEuint8OperatorE2ETestDefinition,
): void {
  defineUnaryEuint8OperatorE2ETestInternal(definition);
}

/**
 * Registers an E2E test case for encrypted `select(ebool, euint8, euint8)`.
 */
export function defineSelectEuint8OperatorE2ETest(
  definition: SelectEuint8OperatorE2ETestDefinition,
): void {
  defineSelectEuint8OperatorE2ETestInternal(definition);
}
