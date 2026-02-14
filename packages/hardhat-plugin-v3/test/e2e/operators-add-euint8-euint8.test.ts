import { runBinaryEuint8OperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators add_euint8_euint8",
  testName: "decrypts concrete clear result for encrypted euint8 + euint8",
  contractName: "TestOperatorAdd",
  operatorMethodName: "add_euint8_euint8",
  leftOperand: 80n,
  rightOperand: 133n,
  expectedResult: 213n,
  runScenario: runBinaryEuint8OperatorScenario,
});
