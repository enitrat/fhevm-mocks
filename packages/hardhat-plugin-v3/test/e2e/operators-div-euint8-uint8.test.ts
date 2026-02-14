import { runScalarEuint8Uint8OperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators div_euint8_uint8",
  testName: "decrypts concrete clear result for encrypted euint8 / uint8",
  contractName: "TestOperatorDiv",
  operatorMethodName: "div_euint8_uint8",
  leftOperand: 210n,
  rightOperand: 5n,
  expectedResult: 42n,
  runScenario: async (params) =>
    runScalarEuint8Uint8OperatorScenario({
      ...params,
      resultErrorLabel: "div",
    }),
});
