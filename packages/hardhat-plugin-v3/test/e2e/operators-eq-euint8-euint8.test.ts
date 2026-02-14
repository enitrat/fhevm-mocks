import { runBinaryEboolOperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEboolOperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators eq_euint8_euint8",
  testName: "decrypts true clear result for encrypted euint8 == euint8",
  contractName: "TestOperatorEq",
  operatorMethodName: "eq_euint8_euint8",
  leftOperand: 221n,
  rightOperand: 221n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});
