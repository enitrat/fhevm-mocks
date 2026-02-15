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

function defineUnaryEuintOperatorE2ETestInternal(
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

function defineSelectEuintOperatorE2ETestInternal(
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
 * Registers an E2E test case for a binary `euint64 -> euint64` operator.
 */
export function defineBinaryEuint64OperatorE2ETest(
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
 * Registers an E2E test case for a binary `euint64 -> ebool` operator.
 */
export function defineBinaryEboolFromEuint64OperatorE2ETest(
  definition: BinaryOperatorE2ETestDefinition<boolean>,
): void {
  defineBinaryOperatorE2ETest(definition);
}

/**
 * Registers an E2E test case for a unary `euint8 -> euint8` operator.
 */
export function defineUnaryEuint8OperatorE2ETest(
  definition: UnaryEuintOperatorE2ETestDefinition,
): void {
  defineUnaryEuintOperatorE2ETestInternal(definition);
}

/**
 * Registers an E2E test case for a unary `euint32 -> euint32` operator.
 */
export function defineUnaryEuint32OperatorE2ETest(
  definition: UnaryEuintOperatorE2ETestDefinition,
): void {
  defineUnaryEuintOperatorE2ETestInternal(definition);
}

/**
 * Registers an E2E test case for a unary `euint64 -> euint64` operator.
 */
export function defineUnaryEuint64OperatorE2ETest(
  definition: UnaryEuintOperatorE2ETestDefinition,
): void {
  defineUnaryEuintOperatorE2ETestInternal(definition);
}

/**
 * Registers an E2E test case for encrypted `select(ebool, euint8, euint8)`.
 */
export function defineSelectEuint8OperatorE2ETest(
  definition: SelectEuintOperatorE2ETestDefinition,
): void {
  defineSelectEuintOperatorE2ETestInternal(definition);
}

/**
 * Registers an E2E test case for encrypted `select(ebool, euint32, euint32)`.
 */
export function defineSelectEuint32OperatorE2ETest(
  definition: SelectEuintOperatorE2ETestDefinition,
): void {
  defineSelectEuintOperatorE2ETestInternal(definition);
}

/**
 * Registers an E2E test case for encrypted `select(ebool, euint64, euint64)`.
 */
export function defineSelectEuint64OperatorE2ETest(
  definition: SelectEuintOperatorE2ETestDefinition,
): void {
  defineSelectEuintOperatorE2ETestInternal(definition);
}
