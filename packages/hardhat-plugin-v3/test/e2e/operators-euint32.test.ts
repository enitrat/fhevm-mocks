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

const OPERATORS_EUINT32_SUITE_NAME = "e2e operators euint32" as const;
const OPERATORS_EUINT32_CONTRACT_NAME = "TestOperatorsEuint32" as const;
const OPERATOR_TYPE = "euint32" as const;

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

async function runBinaryEuint32OperatorScenario(
  params: BinaryScenarioParams,
): Promise<void> {
  await runBinaryEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runScalarEuint32Uint32OperatorScenario(
  params: BinaryScenarioParams,
): Promise<void> {
  await runScalarEuintUintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runUnaryEuint32OperatorScenario(
  params: UnaryScenarioParams,
): Promise<void> {
  await runUnaryEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runSelectEuint32OperatorScenario(
  params: SelectScenarioParams,
): Promise<void> {
  await runSelectEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runBinaryEboolFromEuint32OperatorScenario(
  params: BinaryEboolScenarioParams,
): Promise<void> {
  await runBinaryEboolOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

type Euint32OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: bigint;
  readonly runScenario:
    | typeof runBinaryEuint32OperatorScenario
    | typeof runScalarEuint32Uint32OperatorScenario;
};

type EboolOperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: boolean;
};

type UnaryEuint32OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
  readonly expectedResult: bigint;
};

type SelectEuint32OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
  readonly expectedResult: bigint;
};

const EUINT32_OPERATOR_SCENARIOS: readonly Euint32OperatorScenario[] = [
  {
    testName: "decrypts concrete clear result for encrypted euint32 + euint32",
    operatorMethodName: "add_euint32_euint32",
    leftOperand: 1_700_000_000n,
    rightOperand: 200_000_000n,
    expectedResult: 1_900_000_000n,
    runScenario: runBinaryEuint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 - euint32",
    operatorMethodName: "sub_euint32_euint32",
    leftOperand: 2_000_000_000n,
    rightOperand: 456_789_012n,
    expectedResult: 1_543_210_988n,
    runScenario: runBinaryEuint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 * euint32",
    operatorMethodName: "mul_euint32_euint32",
    leftOperand: 40_000n,
    rightOperand: 1_000n,
    expectedResult: 40_000_000n,
    runScenario: runBinaryEuint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 & euint32",
    operatorMethodName: "and_euint32_euint32",
    leftOperand: 3_926_445_215n,
    rightOperand: 2_858_700_792n,
    expectedResult: 2_852_146_328n,
    runScenario: runBinaryEuint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 | euint32",
    operatorMethodName: "or_euint32_euint32",
    leftOperand: 3_926_445_215n,
    rightOperand: 2_858_700_792n,
    expectedResult: 3_932_999_679n,
    runScenario: runBinaryEuint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 ^ euint32",
    operatorMethodName: "xor_euint32_euint32",
    leftOperand: 3_926_445_215n,
    rightOperand: 2_858_700_792n,
    expectedResult: 1_080_853_351n,
    runScenario: runBinaryEuint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 / uint32",
    operatorMethodName: "div_euint32_uint32",
    leftOperand: 4_000_000_000n,
    rightOperand: 8n,
    expectedResult: 500_000_000n,
    runScenario: runScalarEuint32Uint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 % uint32",
    operatorMethodName: "rem_euint32_uint32",
    leftOperand: 4_000_000_003n,
    rightOperand: 1_000n,
    expectedResult: 3n,
    runScenario: runScalarEuint32Uint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted min(euint32, euint32)",
    operatorMethodName: "min_euint32_euint32",
    leftOperand: 4_294_967_000n,
    rightOperand: 123_456_789n,
    expectedResult: 123_456_789n,
    runScenario: runBinaryEuint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted max(euint32, euint32)",
    operatorMethodName: "max_euint32_euint32",
    leftOperand: 4_294_967_000n,
    rightOperand: 123_456_789n,
    expectedResult: 4_294_967_000n,
    runScenario: runBinaryEuint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 << uint8",
    operatorMethodName: "shl_euint32_uint8",
    leftOperand: 2_049n,
    rightOperand: 4n,
    expectedResult: 32_784n,
    runScenario: runScalarEuint32Uint32OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint32 >> uint8",
    operatorMethodName: "shr_euint32_uint8",
    leftOperand: 2_049n,
    rightOperand: 4n,
    expectedResult: 128n,
    runScenario: runScalarEuint32Uint32OperatorScenario,
  },
];

const EBOOL_OPERATOR_SCENARIOS: readonly EboolOperatorScenario[] = [
  {
    testName: "decrypts true clear result for encrypted euint32 == euint32",
    operatorMethodName: "eq_euint32_euint32",
    leftOperand: 3_777_333_222n,
    rightOperand: 3_777_333_222n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint32 != euint32",
    operatorMethodName: "ne_euint32_euint32",
    leftOperand: 3_777_333_222n,
    rightOperand: 1_234_567_890n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint32 >= euint32",
    operatorMethodName: "ge_euint32_euint32",
    leftOperand: 4_000_000_000n,
    rightOperand: 3_999_999_999n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint32 > euint32",
    operatorMethodName: "gt_euint32_euint32",
    leftOperand: 3_000_000_001n,
    rightOperand: 3_000_000_000n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint32 <= euint32",
    operatorMethodName: "le_euint32_euint32",
    leftOperand: 1_000_000_000n,
    rightOperand: 1_000_000_001n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint32 < euint32",
    operatorMethodName: "lt_euint32_euint32",
    leftOperand: 987_654_321n,
    rightOperand: 987_654_322n,
    expectedResult: true,
  },
];

const UNARY_EUINT32_OPERATOR_SCENARIOS: readonly UnaryEuint32OperatorScenario[] = [
  {
    testName: "decrypts concrete clear result for encrypted neg(euint32)",
    operatorMethodName: "neg_euint32",
    operand: 33n,
    expectedResult: 4_294_967_263n,
  },
  {
    testName: "decrypts concrete clear result for encrypted not(euint32)",
    operatorMethodName: "not_euint32",
    operand: 4_294_901_760n,
    expectedResult: 65_535n,
  },
];

const SELECT_EUINT32_OPERATOR_SCENARIOS: readonly SelectEuint32OperatorScenario[] = [
  {
    testName: "decrypts ifTrue branch for encrypted select(ebool, euint32, euint32)",
    operatorMethodName: "select_ebool_euint32_euint32",
    controlOperand: true,
    ifTrueOperand: 4_200_000_000n,
    ifFalseOperand: 123_456_789n,
    expectedResult: 4_200_000_000n,
  },
  {
    testName: "decrypts ifFalse branch for encrypted select(ebool, euint32, euint32)",
    operatorMethodName: "select_ebool_euint32_euint32",
    controlOperand: false,
    ifTrueOperand: 4_200_000_000n,
    ifFalseOperand: 123_456_789n,
    expectedResult: 123_456_789n,
  },
];

for (const scenario of EUINT32_OPERATOR_SCENARIOS) {
  defineBinaryOperatorE2ETest({
    suiteName: OPERATORS_EUINT32_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT32_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    leftOperand: scenario["leftOperand"],
    rightOperand: scenario["rightOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: scenario["runScenario"],
  });
}

for (const scenario of EBOOL_OPERATOR_SCENARIOS) {
  defineBinaryOperatorE2ETest({
    suiteName: OPERATORS_EUINT32_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT32_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    leftOperand: scenario["leftOperand"],
    rightOperand: scenario["rightOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runBinaryEboolFromEuint32OperatorScenario,
  });
}

for (const scenario of UNARY_EUINT32_OPERATOR_SCENARIOS) {
  defineUnaryEuintOperatorE2ETest({
    suiteName: OPERATORS_EUINT32_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT32_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    operand: scenario["operand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runUnaryEuint32OperatorScenario,
  });
}

for (const scenario of SELECT_EUINT32_OPERATOR_SCENARIOS) {
  defineSelectEuintOperatorE2ETest({
    suiteName: OPERATORS_EUINT32_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT32_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    controlOperand: scenario["controlOperand"],
    ifTrueOperand: scenario["ifTrueOperand"],
    ifFalseOperand: scenario["ifFalseOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runSelectEuint32OperatorScenario,
  });
}
