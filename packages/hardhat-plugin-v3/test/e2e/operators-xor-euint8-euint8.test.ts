import { runBinaryEuint8OperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators xor_euint8_euint8",
  testName: "decrypts concrete clear result for encrypted euint8 ^ euint8",
  contractName: "TestOperatorXor",
  operatorMethodName: "xor_euint8_euint8",
  leftOperand: 239n,
  rightOperand: 14n,
  expectedResult: 225n,
  runScenario: runBinaryEuint8OperatorScenario,
});
