import { runScalarEuint8Uint8OperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators rem_euint8_uint8",
  testName: "decrypts concrete clear result for encrypted euint8 % uint8",
  contractName: "TestOperatorRem",
  operatorMethodName: "rem_euint8_uint8",
  leftOperand: 44n,
  rightOperand: 40n,
  expectedResult: 4n,
  runScenario: async (params) =>
    runScalarEuint8Uint8OperatorScenario({
      ...params,
      resultErrorLabel: "rem",
    }),
});
