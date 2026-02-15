import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createTypedOperatorScenarioRunnersForType,
  createTypedOperatorScenarioRunnersFromDependencies,
} from "./operator-scenario-runner-factory.ts";
import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import * as operatorScenarios from "./operator-scenarios.ts";
import * as operatorTestDefinition from "./operator-test-definition.ts";

describe("operator scenario runner factory", () => {
  it("binds the operator type for all scenario runner categories", async () => {
    type BinaryEuintParams = {
      readonly leftOperand: bigint;
      readonly rightOperand: bigint;
    };
    type ScalarEuintParams = {
      readonly leftOperand: bigint;
      readonly rightOperand: bigint;
    };
    type UnaryEuintParams = {
      readonly operand: bigint;
    };
    type SelectEuintParams = {
      readonly controlOperand: boolean;
      readonly ifTrueOperand: bigint;
      readonly ifFalseOperand: bigint;
    };
    type BinaryEboolParams = {
      readonly leftOperand: bigint;
      readonly rightOperand: bigint;
    };

    const binaryEuintCalls: Array<
      BinaryEuintParams & {
        readonly operatorType: "euint32";
      }
    > = [];
    const scalarEuintCalls: Array<
      ScalarEuintParams & {
        readonly operatorType: "euint32";
      }
    > = [];
    const unaryEuintCalls: Array<
      UnaryEuintParams & {
        readonly operatorType: "euint32";
      }
    > = [];
    const selectEuintCalls: Array<
      SelectEuintParams & {
        readonly operatorType: "euint32";
      }
    > = [];
    const binaryEboolCalls: Array<
      BinaryEboolParams & {
        readonly operatorType: "euint32";
      }
    > = [];

    const runners = createTypedOperatorScenarioRunnersFromDependencies(
      "euint32",
      {
        runBinaryEuintOperatorScenario: async (
          params: BinaryEuintParams & {
            readonly operatorType: "euint32";
          },
        ) => {
          binaryEuintCalls.push(params);
        },
        runScalarEuintUintOperatorScenario: async (
          params: ScalarEuintParams & {
            readonly operatorType: "euint32";
          },
        ) => {
          scalarEuintCalls.push(params);
        },
        runUnaryEuintOperatorScenario: async (
          params: UnaryEuintParams & {
            readonly operatorType: "euint32";
          },
        ) => {
          unaryEuintCalls.push(params);
        },
        runSelectEuintOperatorScenario: async (
          params: SelectEuintParams & {
            readonly operatorType: "euint32";
          },
        ) => {
          selectEuintCalls.push(params);
        },
        runBinaryEboolOperatorScenario: async (
          params: BinaryEboolParams & {
            readonly operatorType: "euint32";
          },
        ) => {
          binaryEboolCalls.push(params);
        },
      },
    );

    await runners.runBinaryEuintOperatorScenario({
      leftOperand: 1n,
      rightOperand: 2n,
    });
    await runners.runScalarEuintUintOperatorScenario({
      leftOperand: 3n,
      rightOperand: 4n,
    });
    await runners.runUnaryEuintOperatorScenario({
      operand: 5n,
    });
    await runners.runSelectEuintOperatorScenario({
      controlOperand: true,
      ifTrueOperand: 6n,
      ifFalseOperand: 7n,
    });
    await runners.runBinaryEboolOperatorScenario({
      leftOperand: 8n,
      rightOperand: 9n,
    });

    assert.equal(binaryEuintCalls.length, 1);
    assert.equal(scalarEuintCalls.length, 1);
    assert.equal(unaryEuintCalls.length, 1);
    assert.equal(selectEuintCalls.length, 1);
    assert.equal(binaryEboolCalls.length, 1);

    const binaryEuintCall = binaryEuintCalls[0];
    const scalarEuintCall = scalarEuintCalls[0];
    const unaryEuintCall = unaryEuintCalls[0];
    const selectEuintCall = selectEuintCalls[0];
    const binaryEboolCall = binaryEboolCalls[0];

    if (
      binaryEuintCall === undefined ||
      scalarEuintCall === undefined ||
      unaryEuintCall === undefined ||
      selectEuintCall === undefined ||
      binaryEboolCall === undefined
    ) {
      throw new Error("Expected all bound scenario runners to execute once");
    }

    assert.deepEqual(binaryEuintCall, {
      leftOperand: 1n,
      rightOperand: 2n,
      operatorType: "euint32",
    });
    assert.deepEqual(scalarEuintCall, {
      leftOperand: 3n,
      rightOperand: 4n,
      operatorType: "euint32",
    });
    assert.deepEqual(unaryEuintCall, {
      operand: 5n,
      operatorType: "euint32",
    });
    assert.deepEqual(selectEuintCall, {
      controlOperand: true,
      ifTrueOperand: 6n,
      ifFalseOperand: 7n,
      operatorType: "euint32",
    });
    assert.deepEqual(binaryEboolCall, {
      leftOperand: 8n,
      rightOperand: 9n,
      operatorType: "euint32",
    });
  });

  it("creates production runners with operatorType bound for all categories", async () => {
    await withE2EFixtureNetworkConnection(async (fixtureContext) => {
      const runners = createTypedOperatorScenarioRunnersForType("euint8");
      const missingContractName = "MissingOperatorContract";

      const assertRejectsWithoutMissingTypeConfig = async (
        operation: () => Promise<void>,
      ): Promise<void> => {
        await assert.rejects(operation, (error) => {
          if (error instanceof Error === false) {
            return false;
          }

          assert.equal(
            /addOperandMethodName|resultMethodName/.test(error.message),
            false,
          );
          return true;
        });
      };

      await assertRejectsWithoutMissingTypeConfig(() =>
        runners["runBinaryEuintOperatorScenario"]({
          hardhatRuntimeEnvironment: fixtureContext["hardhatRuntimeEnvironment"],
          networkConnection: fixtureContext["networkConnection"],
          contractName: missingContractName,
          operatorMethodName: "add_euint8_euint8",
          leftOperand: 1n,
          rightOperand: 2n,
          expectedResult: 3n,
        }),
      );
      await assertRejectsWithoutMissingTypeConfig(() =>
        runners["runScalarEuintUintOperatorScenario"]({
          hardhatRuntimeEnvironment: fixtureContext["hardhatRuntimeEnvironment"],
          networkConnection: fixtureContext["networkConnection"],
          contractName: missingContractName,
          operatorMethodName: "div_euint8_uint8",
          leftOperand: 8n,
          rightOperand: 2n,
          expectedResult: 4n,
        }),
      );
      await assertRejectsWithoutMissingTypeConfig(() =>
        runners["runUnaryEuintOperatorScenario"]({
          hardhatRuntimeEnvironment: fixtureContext["hardhatRuntimeEnvironment"],
          networkConnection: fixtureContext["networkConnection"],
          contractName: missingContractName,
          operatorMethodName: "not_euint8",
          operand: 0n,
          expectedResult: 255n,
        }),
      );
      await assertRejectsWithoutMissingTypeConfig(() =>
        runners["runSelectEuintOperatorScenario"]({
          hardhatRuntimeEnvironment: fixtureContext["hardhatRuntimeEnvironment"],
          networkConnection: fixtureContext["networkConnection"],
          contractName: missingContractName,
          operatorMethodName: "select_ebool_euint8_euint8",
          controlOperand: true,
          ifTrueOperand: 77n,
          ifFalseOperand: 19n,
          expectedResult: 77n,
        }),
      );
      await assertRejectsWithoutMissingTypeConfig(() =>
        runners["runBinaryEboolOperatorScenario"]({
          hardhatRuntimeEnvironment: fixtureContext["hardhatRuntimeEnvironment"],
          networkConnection: fixtureContext["networkConnection"],
          contractName: missingContractName,
          operatorMethodName: "eq_euint8_euint8",
          leftOperand: 99n,
          rightOperand: 99n,
          expectedResult: true,
        }),
      );
    });
  });
});

describe("operator helper surface", () => {
  it("keeps operator scenario helpers consolidated", () => {
    assert.deepEqual(
      Object.keys(operatorScenarios).toSorted(),
      [
        "runBinaryEboolOperatorScenario",
        "runBinaryEuintOperatorScenario",
        "runScalarEuintUintOperatorScenario",
        "runSelectEuintOperatorScenario",
        "runUnaryEuintOperatorScenario",
      ],
    );
  });

  it("keeps operator test definition helpers consolidated", () => {
    assert.deepEqual(
      Object.keys(operatorTestDefinition).toSorted(),
      [
        "defineBinaryOperatorE2ETest",
        "defineSelectEuintOperatorE2ETest",
        "defineUnaryEuintOperatorE2ETest",
      ],
    );
  });
});
