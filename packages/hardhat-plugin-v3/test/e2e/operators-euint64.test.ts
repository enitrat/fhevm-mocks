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

const OPERATORS_EUINT64_SUITE_NAME = "e2e operators euint64" as const;
const OPERATORS_EUINT64_CONTRACT_NAME = "TestOperatorsEuint64" as const;
const OPERATOR_TYPE = "euint64" as const;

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

async function runBinaryEuint64OperatorScenario(
  params: BinaryScenarioParams,
): Promise<void> {
  await runBinaryEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runScalarEuint64Uint64OperatorScenario(
  params: BinaryScenarioParams,
): Promise<void> {
  await runScalarEuintUintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runUnaryEuint64OperatorScenario(
  params: UnaryScenarioParams,
): Promise<void> {
  await runUnaryEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runSelectEuint64OperatorScenario(
  params: SelectScenarioParams,
): Promise<void> {
  await runSelectEuintOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

async function runBinaryEboolFromEuint64OperatorScenario(
  params: BinaryEboolScenarioParams,
): Promise<void> {
  await runBinaryEboolOperatorScenario({
    ...params,
    operatorType: OPERATOR_TYPE,
  });
}

type Euint64OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: bigint;
  readonly runScenario:
    | typeof runBinaryEuint64OperatorScenario
    | typeof runScalarEuint64Uint64OperatorScenario;
};

type EboolOperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: boolean;
};

type UnaryEuint64OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
  readonly expectedResult: bigint;
};

type SelectEuint64OperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
  readonly expectedResult: bigint;
};

const EUINT64_OPERATOR_SCENARIOS: readonly Euint64OperatorScenario[] = [
  {
    testName: "decrypts concrete clear result for encrypted euint64 + euint64",
    operatorMethodName: "add_euint64_euint64",
    leftOperand: 9_000_000_000_000_000_000n,
    rightOperand: 123_456_789n,
    expectedResult: 9_000_000_000_123_456_789n,
    runScenario: runBinaryEuint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 - euint64",
    operatorMethodName: "sub_euint64_euint64",
    leftOperand: 18_000_000_000_000_000_000n,
    rightOperand: 1_234_567_890_123_456_789n,
    expectedResult: 16_765_432_109_876_543_211n,
    runScenario: runBinaryEuint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 * euint64",
    operatorMethodName: "mul_euint64_euint64",
    leftOperand: 4_000_000_000n,
    rightOperand: 3_000_000_000n,
    expectedResult: 12_000_000_000_000_000_000n,
    runScenario: runBinaryEuint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 & euint64",
    operatorMethodName: "and_euint64_euint64",
    leftOperand: 0xFFFF_FFFF_FFFF_FFFFn,
    rightOperand: 0x00FF_00FF_00FF_00FFn,
    expectedResult: 0x00FF_00FF_00FF_00FFn,
    runScenario: runBinaryEuint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 | euint64",
    operatorMethodName: "or_euint64_euint64",
    leftOperand: 0xF0F0_F0F0_F0F0_F0F0n,
    rightOperand: 0x0F0F_0F0F_0F0F_0F0Fn,
    expectedResult: 0xFFFF_FFFF_FFFF_FFFFn,
    runScenario: runBinaryEuint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 ^ euint64",
    operatorMethodName: "xor_euint64_euint64",
    leftOperand: 0xF0F0_F0F0_F0F0_F0F0n,
    rightOperand: 0x0F0F_0F0F_0F0F_0F0Fn,
    expectedResult: 0xFFFF_FFFF_FFFF_FFFFn,
    runScenario: runBinaryEuint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 / uint64",
    operatorMethodName: "div_euint64_uint64",
    leftOperand: 18_000_000_000_000_000_000n,
    rightOperand: 9n,
    expectedResult: 2_000_000_000_000_000_000n,
    runScenario: runScalarEuint64Uint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 % uint64",
    operatorMethodName: "rem_euint64_uint64",
    leftOperand: 18_000_000_000_000_000_007n,
    rightOperand: 1_000_000n,
    expectedResult: 7n,
    runScenario: runScalarEuint64Uint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted min(euint64, euint64)",
    operatorMethodName: "min_euint64_euint64",
    leftOperand: 18_000_000_000_000_000_000n,
    rightOperand: 123_456_789_012_345_678n,
    expectedResult: 123_456_789_012_345_678n,
    runScenario: runBinaryEuint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted max(euint64, euint64)",
    operatorMethodName: "max_euint64_euint64",
    leftOperand: 18_000_000_000_000_000_000n,
    rightOperand: 123_456_789_012_345_678n,
    expectedResult: 18_000_000_000_000_000_000n,
    runScenario: runBinaryEuint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 << uint8",
    operatorMethodName: "shl_euint64_uint8",
    leftOperand: 0x0000_0000_0000_00FFn,
    rightOperand: 16n,
    expectedResult: 0x0000_0000_00FF_0000n,
    runScenario: runScalarEuint64Uint64OperatorScenario,
  },
  {
    testName: "decrypts concrete clear result for encrypted euint64 >> uint8",
    operatorMethodName: "shr_euint64_uint8",
    leftOperand: 0xFF00_0000_0000_0000n,
    rightOperand: 8n,
    expectedResult: 0x00FF_0000_0000_0000n,
    runScenario: runScalarEuint64Uint64OperatorScenario,
  },
];

const EBOOL_OPERATOR_SCENARIOS: readonly EboolOperatorScenario[] = [
  {
    testName: "decrypts true clear result for encrypted euint64 == euint64",
    operatorMethodName: "eq_euint64_euint64",
    leftOperand: 7_777_777_777_777_777_777n,
    rightOperand: 7_777_777_777_777_777_777n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint64 != euint64",
    operatorMethodName: "ne_euint64_euint64",
    leftOperand: 7_777_777_777_777_777_777n,
    rightOperand: 1_234_567_890_123_456_789n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint64 >= euint64",
    operatorMethodName: "ge_euint64_euint64",
    leftOperand: 18_000_000_000_000_000_000n,
    rightOperand: 17_999_999_999_999_999_999n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint64 > euint64",
    operatorMethodName: "gt_euint64_euint64",
    leftOperand: 12_345_678_901_234_567_890n,
    rightOperand: 12_345_678_901_234_567_889n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint64 <= euint64",
    operatorMethodName: "le_euint64_euint64",
    leftOperand: 123_456_789_012_345_678n,
    rightOperand: 123_456_789_012_345_679n,
    expectedResult: true,
  },
  {
    testName: "decrypts true clear result for encrypted euint64 < euint64",
    operatorMethodName: "lt_euint64_euint64",
    leftOperand: 9_876_543_210_987_654_320n,
    rightOperand: 9_876_543_210_987_654_321n,
    expectedResult: true,
  },
];

const UNARY_EUINT64_OPERATOR_SCENARIOS: readonly UnaryEuint64OperatorScenario[] = [
  {
    testName: "decrypts concrete clear result for encrypted neg(euint64)",
    operatorMethodName: "neg_euint64",
    operand: 33n,
    expectedResult: 18_446_744_073_709_551_583n,
  },
  {
    testName: "decrypts concrete clear result for encrypted not(euint64)",
    operatorMethodName: "not_euint64",
    operand: 0x00FF_00FF_00FF_00FFn,
    expectedResult: 0xFF00_FF00_FF00_FF00n,
  },
];

const SELECT_EUINT64_OPERATOR_SCENARIOS: readonly SelectEuint64OperatorScenario[] = [
  {
    testName: "decrypts ifTrue branch for encrypted select(ebool, euint64, euint64)",
    operatorMethodName: "select_ebool_euint64_euint64",
    controlOperand: true,
    ifTrueOperand: 9_000_000_000_000_000_001n,
    ifFalseOperand: 1_111_111_111_111_111_111n,
    expectedResult: 9_000_000_000_000_000_001n,
  },
  {
    testName: "decrypts ifFalse branch for encrypted select(ebool, euint64, euint64)",
    operatorMethodName: "select_ebool_euint64_euint64",
    controlOperand: false,
    ifTrueOperand: 9_000_000_000_000_000_001n,
    ifFalseOperand: 1_111_111_111_111_111_111n,
    expectedResult: 1_111_111_111_111_111_111n,
  },
];

for (const scenario of EUINT64_OPERATOR_SCENARIOS) {
  defineBinaryOperatorE2ETest({
    suiteName: OPERATORS_EUINT64_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT64_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    leftOperand: scenario["leftOperand"],
    rightOperand: scenario["rightOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: scenario["runScenario"],
  });
}

for (const scenario of UNARY_EUINT64_OPERATOR_SCENARIOS) {
  defineUnaryEuintOperatorE2ETest({
    suiteName: OPERATORS_EUINT64_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT64_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    operand: scenario["operand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runUnaryEuint64OperatorScenario,
  });
}

for (const scenario of SELECT_EUINT64_OPERATOR_SCENARIOS) {
  defineSelectEuintOperatorE2ETest({
    suiteName: OPERATORS_EUINT64_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT64_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    controlOperand: scenario["controlOperand"],
    ifTrueOperand: scenario["ifTrueOperand"],
    ifFalseOperand: scenario["ifFalseOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runSelectEuint64OperatorScenario,
  });
}

for (const scenario of EBOOL_OPERATOR_SCENARIOS) {
  defineBinaryOperatorE2ETest({
    suiteName: OPERATORS_EUINT64_SUITE_NAME,
    testName: scenario["testName"],
    contractName: OPERATORS_EUINT64_CONTRACT_NAME,
    operatorMethodName: scenario["operatorMethodName"],
    leftOperand: scenario["leftOperand"],
    rightOperand: scenario["rightOperand"],
    expectedResult: scenario["expectedResult"],
    runScenario: runBinaryEboolFromEuint64OperatorScenario,
  });
}
