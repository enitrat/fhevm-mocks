import {
  runBinaryEboolOperatorScenario,
  runBinaryEuintOperatorScenario,
  runSelectEuintOperatorScenario,
  runScalarEuintUintOperatorScenario,
  runUnaryEuintOperatorScenario,
} from "./operator-scenarios.ts";
import {
  defineBinaryOperatorE2ETest,
  defineSelectEuintOperatorE2ETest,
  defineUnaryEuintOperatorE2ETest,
} from "./operator-test-definition.ts";

const OPERATORS_EUINT8_SUITE_NAME = "e2e operators euint8" as const;
const OPERATORS_EUINT8_CONTRACT_NAME = "TestOperatorsEuint8" as const;
const OPERATOR_TYPE = "euint8" as const;

type BinaryScenarioParams = Omit<
  Parameters<typeof runBinaryEuintOperatorScenario>[0],
  "operatorType"
>;

type UnaryScenarioParams = Omit<
  Parameters<typeof runUnaryEuintOperatorScenario>[0],
  "operatorType"
>;

type SelectScenarioParams = Omit<
  Parameters<typeof runSelectEuintOperatorScenario>[0],
  "operatorType"
>;

type BinaryEboolScenarioParams = Omit<
  Parameters<typeof runBinaryEboolOperatorScenario>[0],
  "operatorType"
>;

async function runBinaryEuint8OperatorScenario(
  params: BinaryScenarioParams,
): Promise<void> {
  await runBinaryEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runScalarEuint8Uint8OperatorScenario(
  params: BinaryScenarioParams,
): Promise<void> {
  await runScalarEuintUintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runUnaryEuint8OperatorScenario(
  params: UnaryScenarioParams,
): Promise<void> {
  await runUnaryEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runSelectEuint8OperatorScenario(
  params: SelectScenarioParams,
): Promise<void> {
  await runSelectEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runBinaryEboolEuint8OperatorScenario(
  params: BinaryEboolScenarioParams,
): Promise<void> {
  await runBinaryEboolOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

type Euint8OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: bigint;
  readonly runScenario:
    | typeof runBinaryEuint8OperatorScenario
    | typeof runScalarEuint8Uint8OperatorScenario;
};

type EboolOperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: boolean;
};

type UnaryEuint8OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
  readonly expectedResult: bigint;
};

type SelectEuint8OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
  readonly expectedResult: bigint;
};

const EUINT8_OPERATOR_SCENARIOS: readonly Euint8OperatorScenario[] = [
  {
    testName: "decrypts concrete clear result for encrypted euint8 + euint8",
    operatorMethodName: "add_euint8_euint8",
    leftOperand: 80n,
    rightOperand: 133n,
    expectedResult: 213n,
    runScenario: runBinaryEuint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 - euint8",
    operatorMethodName: "sub_euint8_euint8",
    leftOperand: 211n,
    rightOperand: 34n,
    expectedResult: 177n,
    runScenario: runBinaryEuint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 * euint8",
    operatorMethodName: "mul_euint8_euint8",
    leftOperand: 13n,
    rightOperand: 7n,
    expectedResult: 91n,
    runScenario: runBinaryEuint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 & euint8",
    operatorMethodName: "and_euint8_euint8",
    leftOperand: 200n,
    rightOperand: 121n,
    expectedResult: 72n,
    runScenario: runBinaryEuint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 | euint8",
    operatorMethodName: "or_euint8_euint8",
    leftOperand: 119n,
    rightOperand: 37n,
    expectedResult: 119n,
    runScenario: runBinaryEuint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 ^ euint8",
    operatorMethodName: "xor_euint8_euint8",
    leftOperand: 239n,
    rightOperand: 14n,
    expectedResult: 225n,
    runScenario: runBinaryEuint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 / uint8",
    operatorMethodName: "div_euint8_uint8",
    leftOperand: 210n,
    rightOperand: 5n,
    expectedResult: 42n,
    runScenario: runScalarEuint8Uint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 % uint8",
    operatorMethodName: "rem_euint8_uint8",
    leftOperand: 44n,
    rightOperand: 40n,
    expectedResult: 4n,
    runScenario: runScalarEuint8Uint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted min(euint8, euint8)",
    operatorMethodName: "min_euint8_euint8",
    leftOperand: 210n,
    rightOperand: 45n,
    expectedResult: 45n,
    runScenario: runBinaryEuint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted max(euint8, euint8)",
    operatorMethodName: "max_euint8_euint8",
    leftOperand: 210n,
    rightOperand: 45n,
    expectedResult: 210n,
    runScenario: runBinaryEuint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 << uint8",
    operatorMethodName: "shl_euint8_uint8",
    leftOperand: 9n,
    rightOperand: 4n,
    expectedResult: 144n,
    runScenario: runScalarEuint8Uint8OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint8 >> uint8",
    operatorMethodName: "shr_euint8_uint8",
    leftOperand: 144n,
    rightOperand: 3n,
    expectedResult: 18n,
    runScenario: runScalarEuint8Uint8OperatorScenario,
  },
];

const EBOOL_OPERATOR_SCENARIOS: readonly EboolOperatorScenario[] = [
  {
    testName: "decrypts true clear result for encrypted euint8 == euint8",
    operatorMethodName: "eq_euint8_euint8",
    leftOperand: 221n,
    rightOperand: 221n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint8 != euint8",
    operatorMethodName: "ne_euint8_euint8",
    leftOperand: 151n,
    rightOperand: 233n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint8 >= euint8",
    operatorMethodName: "ge_euint8_euint8",
    leftOperand: 233n,
    rightOperand: 151n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint8 > euint8",
    operatorMethodName: "gt_euint8_euint8",
    leftOperand: 201n,
    rightOperand: 77n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint8 <= euint8",
    operatorMethodName: "le_euint8_euint8",
    leftOperand: 77n,
    rightOperand: 201n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint8 < euint8",
    operatorMethodName: "lt_euint8_euint8",
    leftOperand: 194n,
    rightOperand: 198n,
    expectedResult: true,
  },
];

const UNARY_EUINT8_OPERATOR_SCENARIOS: readonly UnaryEuint8OperatorScenario[] = [
  {
    testName: "decrypts concrete clear result for encrypted neg(euint8)",
    operatorMethodName: "neg_euint8",
    operand: 33n,
    expectedResult: 223n,
  },
  {
    testName: "decrypts concrete clear result for encrypted not(euint8)",
    operatorMethodName: "not_euint8",
    operand: 170n,
    expectedResult: 85n,
  },
];

const SELECT_EUINT8_OPERATOR_SCENARIOS: readonly SelectEuint8OperatorScenario[] = [
  {
    testName: "decrypts ifTrue branch for encrypted select(ebool, euint8, euint8)",
    operatorMethodName: "select_ebool_euint8_euint8",
    controlOperand: true,
    ifTrueOperand: 77n,
    ifFalseOperand: 19n,
    expectedResult: 77n,
  },
  {
    testName: "decrypts ifFalse branch for encrypted select(ebool, euint8, euint8)",
    operatorMethodName: "select_ebool_euint8_euint8",
    controlOperand: false,
    ifTrueOperand: 77n,
    ifFalseOperand: 19n,
    expectedResult: 19n,
  },
];

for (const scenario of EUINT8_OPERATOR_SCENARIOS) {
  defineBinaryOperatorE2ETest({
    suiteName: OPERATORS_EUINT8_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT8_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    leftOperand: scenario["leftOperand"],
    rightOperand: scenario["rightOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: scenario["runScenario"],
  });
}

for (const scenario of UNARY_EUINT8_OPERATOR_SCENARIOS) {
  defineUnaryEuintOperatorE2ETest({
    suiteName: OPERATORS_EUINT8_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT8_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    operand: scenario["operand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runUnaryEuint8OperatorScenario,
  });
}

for (const scenario of SELECT_EUINT8_OPERATOR_SCENARIOS) {
  defineSelectEuintOperatorE2ETest({
    suiteName: OPERATORS_EUINT8_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT8_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    controlOperand: scenario["controlOperand"],
    ifTrueOperand: scenario["ifTrueOperand"],
    ifFalseOperand: scenario["ifFalseOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runSelectEuint8OperatorScenario,
  });
}

for (const scenario of EBOOL_OPERATOR_SCENARIOS) {
  defineBinaryOperatorE2ETest({
    suiteName: OPERATORS_EUINT8_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT8_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    leftOperand: scenario["leftOperand"],
    rightOperand: scenario["rightOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runBinaryEboolEuint8OperatorScenario,
  });
}
