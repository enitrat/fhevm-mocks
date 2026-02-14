import { runBinaryEuint8OperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators mul_euint8_euint8",
  testName: "decrypts concrete clear result for encrypted euint8 * euint8",
  contractName: "TestOperatorMul",
  operatorMethodName: "mul_euint8_euint8",
  leftOperand: 13n,
  rightOperand: 7n,
  expectedResult: 91n,
  runScenario: runBinaryEuint8OperatorScenario,
});
