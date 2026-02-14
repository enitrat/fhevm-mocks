import { runBinaryEuint8OperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators or_euint8_euint8",
  testName: "decrypts concrete clear result for encrypted euint8 | euint8",
  contractName: "TestOperatorOr",
  operatorMethodName: "or_euint8_euint8",
  leftOperand: 119n,
  rightOperand: 37n,
  expectedResult: 119n,
  runScenario: runBinaryEuint8OperatorScenario,
});
