import { runBinaryEuint8OperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators sub_euint8_euint8",
  testName: "decrypts concrete clear result for encrypted euint8 - euint8",
  contractName: "TestOperatorSub",
  operatorMethodName: "sub_euint8_euint8",
  leftOperand: 211n,
  rightOperand: 34n,
  expectedResult: 177n,
  runScenario: runBinaryEuint8OperatorScenario,
});
