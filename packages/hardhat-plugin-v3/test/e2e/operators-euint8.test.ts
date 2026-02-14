import {
  runBinaryEboolOperatorScenario,
  runBinaryEuint8OperatorScenario,
  runScalarEuint8Uint8OperatorScenario,
} from "./operator-scenarios.ts";
import {
  defineBinaryEboolOperatorE2ETest,
  defineBinaryEuint8OperatorE2ETest,
} from "./operator-test-definition.ts";

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts concrete clear result for encrypted euint8 + euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "add_euint8_euint8",
  leftOperand: 80n,
  rightOperand: 133n,
  expectedResult: 213n,
  runScenario: runBinaryEuint8OperatorScenario,
});

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts concrete clear result for encrypted euint8 - euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "sub_euint8_euint8",
  leftOperand: 211n,
  rightOperand: 34n,
  expectedResult: 177n,
  runScenario: runBinaryEuint8OperatorScenario,
});

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts concrete clear result for encrypted euint8 * euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "mul_euint8_euint8",
  leftOperand: 13n,
  rightOperand: 7n,
  expectedResult: 91n,
  runScenario: runBinaryEuint8OperatorScenario,
});

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts concrete clear result for encrypted euint8 & euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "and_euint8_euint8",
  leftOperand: 200n,
  rightOperand: 121n,
  expectedResult: 72n,
  runScenario: runBinaryEuint8OperatorScenario,
});

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts concrete clear result for encrypted euint8 | euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "or_euint8_euint8",
  leftOperand: 119n,
  rightOperand: 37n,
  expectedResult: 119n,
  runScenario: runBinaryEuint8OperatorScenario,
});

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts concrete clear result for encrypted euint8 ^ euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "xor_euint8_euint8",
  leftOperand: 239n,
  rightOperand: 14n,
  expectedResult: 225n,
  runScenario: runBinaryEuint8OperatorScenario,
});

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts concrete clear result for encrypted euint8 / uint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "div_euint8_uint8",
  leftOperand: 210n,
  rightOperand: 5n,
  expectedResult: 42n,
  runScenario: runScalarEuint8Uint8OperatorScenario,
});

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts concrete clear result for encrypted euint8 % uint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "rem_euint8_uint8",
  leftOperand: 44n,
  rightOperand: 40n,
  expectedResult: 4n,
  runScenario: runScalarEuint8Uint8OperatorScenario,
});

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts true clear result for encrypted euint8 == euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "eq_euint8_euint8",
  leftOperand: 221n,
  rightOperand: 221n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts true clear result for encrypted euint8 != euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "ne_euint8_euint8",
  leftOperand: 151n,
  rightOperand: 233n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts true clear result for encrypted euint8 >= euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "ge_euint8_euint8",
  leftOperand: 233n,
  rightOperand: 151n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts true clear result for encrypted euint8 > euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "gt_euint8_euint8",
  leftOperand: 201n,
  rightOperand: 77n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts true clear result for encrypted euint8 <= euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "le_euint8_euint8",
  leftOperand: 77n,
  rightOperand: 201n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});

defineBinaryEboolOperatorE2ETest({
  suiteName: "e2e operators euint8",
  testName: "decrypts true clear result for encrypted euint8 < euint8",
  contractName: "TestOperatorsEuint8",
  operatorMethodName: "lt_euint8_euint8",
  leftOperand: 194n,
  rightOperand: 198n,
  expectedResult: true,
  runScenario: runBinaryEboolOperatorScenario,
});
