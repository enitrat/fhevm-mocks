import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createTypedOperatorScenarioRunnersForType,
  createTypedOperatorScenarioRunnersFromDependencies,
} from "./operator-scenario-runner-factory.ts";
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

  it("creates the full production runner set", () => {
    const runners = createTypedOperatorScenarioRunnersForType("euint8");

    assert.equal(typeof runners["runBinaryEuintOperatorScenario"], "function");
    assert.equal(
      typeof runners["runScalarEuintUintOperatorScenario"],
      "function",
    );
    assert.equal(typeof runners["runUnaryEuintOperatorScenario"], "function");
    assert.equal(typeof runners["runSelectEuintOperatorScenario"], "function");
    assert.equal(typeof runners["runBinaryEboolOperatorScenario"], "function");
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
