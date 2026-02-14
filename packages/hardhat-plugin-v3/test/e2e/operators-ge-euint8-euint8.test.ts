import { runBinaryEboolOperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEboolOperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators ge_euint8_euint8",
  testName: "decrypts true clear result for encrypted euint8 >= euint8",
  contractName: "TestOperatorGe",
  operatorMethodName: "ge_euint8_euint8",
  leftOperand: 233n,
  rightOperand: 151n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});
