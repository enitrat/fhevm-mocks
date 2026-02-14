import { runBinaryEuint8OperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators and_euint8_euint8",
  testName: "decrypts concrete clear result for encrypted euint8 & euint8",
  contractName: "TestOperatorAnd",
  operatorMethodName: "and_euint8_euint8",
  leftOperand: 200n,
  rightOperand: 121n,
  expectedResult: 72n,
  runScenario: runBinaryEuint8OperatorScenario,
});
