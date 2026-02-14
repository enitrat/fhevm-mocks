import { runBinaryEboolOperatorScenario } from "./operator-scenarios.ts";
import { defineBinaryEboolOperatorE2ETest } from "./operator-test-definition.ts";

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators ne_euint8_euint8",
  testName: "decrypts true clear result for encrypted euint8 != euint8",
  contractName: "TestOperatorNe",
  operatorMethodName: "ne_euint8_euint8",
  leftOperand: 151n,
  rightOperand: 233n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});
