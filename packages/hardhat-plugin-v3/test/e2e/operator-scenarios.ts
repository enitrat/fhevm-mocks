import assert from "node:assert/strict";

import {
  FhevmType,
  type FhevmTypeEuint,
} from "@fhevm/mock-utils";
import { hexlify } from "ethers";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import {
  setupMockInfrastructure,
} from "./mock-fhevm-infrastructure.ts";
import type { E2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  type DeployableE2EContract,
  deployInitializedE2EContract,
  getRequiredMethod,
  queryRequiredClearTextBigInt,
  waitForUnknownWaitableTransaction,
} from "./scenario-helpers.ts";
import { isRecord } from "./type-guards.ts";

type BinaryEuint8OperatorContract = DeployableE2EContract &
  Record<string, unknown> & {
    resEuint8(): Promise<string>;
  };

type BinaryEuint32OperatorContract = DeployableE2EContract &
  Record<string, unknown> & {
    resEuint32(): Promise<string>;
  };

type BinaryEuint64OperatorContract = DeployableE2EContract &
  Record<string, unknown> & {
    resEuint64(): Promise<string>;
  };

type BinaryEboolOperatorContract = DeployableE2EContract &
  Record<string, unknown> & {
    resEbool(): Promise<string>;
  };

type BinaryOperatorContract =
  | BinaryEuint8OperatorContract
  | BinaryEuint32OperatorContract
  | BinaryEuint64OperatorContract
  | BinaryEboolOperatorContract;

type BinaryOperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
};

type UnaryEuintOperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
};

type SelectEuintOperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
};

type BinaryOperatorScenarioExecution = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly contractAddress: string;
  readonly encryptedResult: string;
  readonly coprocessor: Awaited<
    ReturnType<typeof setupMockInfrastructure>
  >["coprocessor"];
  readonly alice: Awaited<ReturnType<typeof setupMockInfrastructure>>["alice"];
};

type BinaryOperatorScenarioContext = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly contract: BinaryOperatorContract;
  readonly contractAddress: string;
  readonly coprocessor: BinaryOperatorScenarioExecution["coprocessor"];
  readonly alice: BinaryOperatorScenarioExecution["alice"];
};

type EuintInputMethodName = "add8" | "add32" | "add64";
type EuintResultMethodName = "resEuint8" | "resEuint32" | "resEuint64";
type BinaryScenarioResultMethodName = EuintResultMethodName | "resEbool";

function assertIsBinaryOperatorContract(
  contractCandidate: unknown,
): asserts contractCandidate is BinaryOperatorContract {
  if (isRecord(contractCandidate) === false) {
    throw new Error("Expected operator contract object");
  }

  const waitForDeployment = contractCandidate["waitForDeployment"];
  const getAddress = contractCandidate["getAddress"];
  const resEuint8 = contractCandidate["resEuint8"];
  const resEuint32 = contractCandidate["resEuint32"];
  const resEuint64 = contractCandidate["resEuint64"];
  const resEbool = contractCandidate["resEbool"];

  if (typeof waitForDeployment !== "function") {
    throw new Error("Expected operator contract waitForDeployment() method");
  }

  if (typeof getAddress !== "function") {
    throw new Error("Expected operator contract getAddress() method");
  }

  if (
    typeof resEuint8 !== "function" &&
    typeof resEuint32 !== "function" &&
    typeof resEuint64 !== "function" &&
    typeof resEbool !== "function"
  ) {
    throw new Error(
      "Expected operator contract resEuint8(), resEuint32(), resEuint64(), or resEbool() method",
    );
  }
}

async function prepareBinaryOperatorScenarioContext(
  params: Pick<
    BinaryOperatorScenarioParams,
    "hardhatRuntimeEnvironment" | "networkConnection" | "contractName"
  >,
): Promise<BinaryOperatorScenarioContext> {
  const {
    hardhatRuntimeEnvironment,
    networkConnection,
    contractName,
  } = params;
  const { alice, coprocessor } =
    await setupMockInfrastructure(networkConnection);

  const contractFactory = await networkConnection["ethers"].getContractFactory<
    [],
    BinaryOperatorContract
  >(contractName, alice);
  const { contract, contractAddress } = await deployInitializedE2EContract(
    hardhatRuntimeEnvironment,
    contractFactory,
    contractName,
  );
  assertIsBinaryOperatorContract(contract);

  return {
    hardhatRuntimeEnvironment,
    contract,
    contractAddress,
    coprocessor,
    alice,
  };
}

async function readRequiredEncryptedResult<
  ContractType extends object,
  MethodName extends keyof ContractType,
>(
  contract: ContractType,
  resultMethodName: MethodName,
  errorMessage: string,
): Promise<string> {
  const readResultMethod = getRequiredMethod(contract, resultMethodName);
  const encryptedResultCandidate = await Promise.resolve(readResultMethod());
  if (typeof encryptedResultCandidate !== "string") {
    throw new Error(errorMessage);
  }

  return encryptedResultCandidate;
}

function addEuintOperand(
  encryptedInputBuilder: ReturnType<
    HardhatRuntimeEnvironment["fhevm"]["createEncryptedInput"]
  >,
  methodName: EuintInputMethodName,
  operand: bigint,
): void {
  if (methodName === "add8") {
    encryptedInputBuilder.add8(operand);
    return;
  }

  if (methodName === "add32") {
    encryptedInputBuilder.add32(operand);
    return;
  }

  encryptedInputBuilder.add64(operand);
}

async function assertEuintResultMatchesExpected(
  params: BinaryOperatorScenarioExecution & {
    readonly expectedResult: bigint;
    readonly fhevmType: FhevmTypeEuint;
  },
): Promise<void> {
  const {
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult,
    coprocessor,
    alice,
    expectedResult,
    fhevmType,
  } = params;
  const pluginDecryptedResult = await hardhatRuntimeEnvironment["fhevm"][
    "userDecryptEuint"
  ](
    fhevmType,
    encryptedResult,
    contractAddress,
    alice,
  );
  const clearResult = await queryRequiredClearTextBigInt(
    coprocessor,
    encryptedResult,
    "Expected decrypted clear text value",
  );

  assert.equal(clearResult, expectedResult);
  assert.equal(pluginDecryptedResult, expectedResult);
}

async function assertEboolResultMatchesExpected(
  params: BinaryOperatorScenarioExecution & {
    readonly expectedResult: boolean;
  },
): Promise<void> {
  const {
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult,
    coprocessor,
    alice,
    expectedResult,
  } = params;
  const pluginDecryptedResult = await hardhatRuntimeEnvironment["fhevm"].userDecryptEbool(
    encryptedResult,
    contractAddress,
    alice,
  );
  const clearResult = (await queryRequiredClearTextBigInt(
    coprocessor,
    encryptedResult,
    "Expected decrypted clear text value",
  )) === 1n;

  assert.equal(clearResult, expectedResult);
  assert.equal(pluginDecryptedResult, expectedResult);
}

async function executeBinaryEuintOperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly addOperandMethodName: EuintInputMethodName;
    readonly resultMethodName: BinaryScenarioResultMethodName;
  },
): Promise<BinaryOperatorScenarioExecution> {
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    leftOperand,
    rightOperand,
    addOperandMethodName,
    resultMethodName,
  } = params;
  const {
    hardhatRuntimeEnvironment,
    contract,
    contractAddress,
    coprocessor,
    alice,
  } = await prepareBinaryOperatorScenarioContext({
    hardhatRuntimeEnvironment: params["hardhatRuntimeEnvironment"],
    networkConnection,
    contractName,
  });

  const encryptedInputBuilder = hardhatRuntimeEnvironment[
    "fhevm"
  ].createEncryptedInput(
    contractAddress,
    alice.address,
  );
  addEuintOperand(encryptedInputBuilder, addOperandMethodName, leftOperand);
  addEuintOperand(encryptedInputBuilder, addOperandMethodName, rightOperand);
  const encryptedInputs = await encryptedInputBuilder.encrypt();

  const firstHandle = getRequiredArrayValue(
    encryptedInputs["handles"],
    0,
    `Expected first encrypted handle for ${String(operatorMethodName)}`,
  );
  const secondHandle = getRequiredArrayValue(
    encryptedInputs["handles"],
    1,
    `Expected second encrypted handle for ${String(operatorMethodName)}`,
  );

  const operatorMethod = getRequiredMethod(contract, operatorMethodName);
  const operatorTransactionCandidate = await Promise.resolve(
    operatorMethod(
      hexlify(firstHandle),
      hexlify(secondHandle),
      hexlify(encryptedInputs["inputProof"]),
    ),
  );
  await waitForUnknownWaitableTransaction(
    operatorTransactionCandidate,
    `${String(operatorMethodName)} transaction response`,
  );

  const encryptedResultCandidate = await readRequiredEncryptedResult(
    contract,
    resultMethodName,
    "Expected operator result encrypted handle as hex string",
  );

  return {
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult: encryptedResultCandidate,
    coprocessor,
    alice,
  };
}

async function runScalarEuintUintOperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: bigint;
    readonly addOperandMethodName: EuintInputMethodName;
    readonly resultMethodName: EuintResultMethodName;
    readonly fhevmType: FhevmTypeEuint;
  },
): Promise<void> {
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    leftOperand,
    rightOperand,
    expectedResult,
    addOperandMethodName,
    resultMethodName,
    fhevmType,
  } = params;
  const {
    hardhatRuntimeEnvironment,
    contract,
    contractAddress,
    coprocessor,
    alice,
  } = await prepareBinaryOperatorScenarioContext({
    hardhatRuntimeEnvironment: params["hardhatRuntimeEnvironment"],
    networkConnection,
    contractName,
  });

  const encryptedInputBuilder = hardhatRuntimeEnvironment[
    "fhevm"
  ].createEncryptedInput(
    contractAddress,
    alice.address,
  );
  addEuintOperand(encryptedInputBuilder, addOperandMethodName, leftOperand);
  const encryptedInputs = await encryptedInputBuilder.encrypt();
  const leftHandle = getRequiredArrayValue(
    encryptedInputs["handles"],
    0,
    `Expected encrypted handle for ${String(operatorMethodName)}`,
  );

  const operatorMethod = getRequiredMethod(contract, operatorMethodName);
  const operatorTransactionCandidate = await Promise.resolve(
    operatorMethod(
      hexlify(leftHandle),
      rightOperand,
      hexlify(encryptedInputs["inputProof"]),
    ),
  );
  await waitForUnknownWaitableTransaction(
    operatorTransactionCandidate,
    `${String(operatorMethodName)} transaction response`,
  );

  const encryptedResult = await readRequiredEncryptedResult(
    contract,
    resultMethodName,
    `Expected ${String(operatorMethodName)} result encrypted handle as hex string`,
  );

  await assertEuintResultMatchesExpected({
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult,
    coprocessor,
    alice,
    expectedResult,
    fhevmType,
  });
}

/**
 * Runs a binary euint8 operator E2E scenario and verifies both coprocessor and
 * plugin user decrypt outputs match the expected clear result.
 */
export async function runBinaryEuint8OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  const { expectedResult } = params;
  const execution = await executeBinaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add8",
    resultMethodName: "resEuint8",
  });
  await assertEuintResultMatchesExpected({
    ...execution,
    expectedResult,
    fhevmType: FhevmType.euint8,
  });
}

/**
 * Runs a scalar `euint8 x uint8 -> euint8` operator E2E scenario and verifies
 * both coprocessor and plugin decrypt outputs match the expected clear result.
 */
export async function runScalarEuint8Uint8OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runScalarEuintUintOperatorScenario({
    ...params,
    addOperandMethodName: "add8",
    resultMethodName: "resEuint8",
    fhevmType: FhevmType.euint8,
  });
}

async function runUnaryEuintOperatorScenario(
  params: UnaryEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
    readonly addOperandMethodName: EuintInputMethodName;
    readonly resultMethodName: EuintResultMethodName;
    readonly fhevmType: FhevmTypeEuint;
  },
): Promise<void> {
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    operand,
    expectedResult,
    addOperandMethodName,
    resultMethodName,
    fhevmType,
  } = params;
  const {
    hardhatRuntimeEnvironment,
    contract,
    contractAddress,
    coprocessor,
    alice,
  } = await prepareBinaryOperatorScenarioContext({
    hardhatRuntimeEnvironment: params["hardhatRuntimeEnvironment"],
    networkConnection,
    contractName,
  });

  const encryptedInputBuilder = hardhatRuntimeEnvironment[
    "fhevm"
  ].createEncryptedInput(
    contractAddress,
    alice.address,
  );
  addEuintOperand(encryptedInputBuilder, addOperandMethodName, operand);
  const encryptedInputs = await encryptedInputBuilder.encrypt();
  const operandHandle = getRequiredArrayValue(
    encryptedInputs["handles"],
    0,
    `Expected encrypted handle for ${String(operatorMethodName)}`,
  );

  const operatorMethod = getRequiredMethod(contract, operatorMethodName);
  const operatorTransactionCandidate = await Promise.resolve(
    operatorMethod(
      hexlify(operandHandle),
      hexlify(encryptedInputs["inputProof"]),
    ),
  );
  await waitForUnknownWaitableTransaction(
    operatorTransactionCandidate,
    `${String(operatorMethodName)} transaction response`,
  );

  const encryptedResultCandidate = await readRequiredEncryptedResult(
    contract,
    resultMethodName,
    `Expected ${String(operatorMethodName)} result encrypted handle as hex string`,
  );

  await assertEuintResultMatchesExpected({
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult: encryptedResultCandidate,
    coprocessor,
    alice,
    expectedResult,
    fhevmType,
  });
}

async function runSelectEuintOperatorScenario(
  params: SelectEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
    readonly addOperandMethodName: EuintInputMethodName;
    readonly resultMethodName: EuintResultMethodName;
    readonly fhevmType: FhevmTypeEuint;
  },
): Promise<void> {
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    controlOperand,
    ifTrueOperand,
    ifFalseOperand,
    expectedResult,
    addOperandMethodName,
    resultMethodName,
    fhevmType,
  } = params;
  const {
    hardhatRuntimeEnvironment,
    contract,
    contractAddress,
    coprocessor,
    alice,
  } = await prepareBinaryOperatorScenarioContext({
    hardhatRuntimeEnvironment: params["hardhatRuntimeEnvironment"],
    networkConnection,
    contractName,
  });

  const encryptedInputBuilder = hardhatRuntimeEnvironment[
    "fhevm"
  ].createEncryptedInput(
    contractAddress,
    alice.address,
  );
  encryptedInputBuilder.addBool(controlOperand);
  addEuintOperand(encryptedInputBuilder, addOperandMethodName, ifTrueOperand);
  addEuintOperand(encryptedInputBuilder, addOperandMethodName, ifFalseOperand);
  const encryptedInputs = await encryptedInputBuilder.encrypt();
  const controlHandle = getRequiredArrayValue(
    encryptedInputs["handles"],
    0,
    `Expected control handle for ${String(operatorMethodName)}`,
  );
  const ifTrueHandle = getRequiredArrayValue(
    encryptedInputs["handles"],
    1,
    `Expected ifTrue handle for ${String(operatorMethodName)}`,
  );
  const ifFalseHandle = getRequiredArrayValue(
    encryptedInputs["handles"],
    2,
    `Expected ifFalse handle for ${String(operatorMethodName)}`,
  );

  const operatorMethod = getRequiredMethod(contract, operatorMethodName);
  const operatorTransactionCandidate = await Promise.resolve(
    operatorMethod(
      hexlify(controlHandle),
      hexlify(ifTrueHandle),
      hexlify(ifFalseHandle),
      hexlify(encryptedInputs["inputProof"]),
    ),
  );
  await waitForUnknownWaitableTransaction(
    operatorTransactionCandidate,
    `${String(operatorMethodName)} transaction response`,
  );

  const encryptedResultCandidate = await readRequiredEncryptedResult(
    contract,
    resultMethodName,
    `Expected ${String(operatorMethodName)} result encrypted handle as hex string`,
  );

  await assertEuintResultMatchesExpected({
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult: encryptedResultCandidate,
    coprocessor,
    alice,
    expectedResult,
    fhevmType,
  });
}

/**
 * Runs a unary `euint8 -> euint8` operator E2E scenario and verifies both
 * coprocessor and plugin decrypt outputs match the expected clear result.
 */
export async function runUnaryEuint8OperatorScenario(
  params: UnaryEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runUnaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add8",
    resultMethodName: "resEuint8",
    fhevmType: FhevmType.euint8,
  });
}

/**
 * Runs an encrypted `select(ebool, euint8, euint8) -> euint8` E2E scenario and
 * verifies both coprocessor and plugin decrypt outputs match the expected clear
 * result.
 */
export async function runSelectEuint8OperatorScenario(
  params: SelectEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runSelectEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add8",
    resultMethodName: "resEuint8",
    fhevmType: FhevmType.euint8,
  });
}

/**
 * Runs a binary euint8 comparison E2E scenario and verifies both coprocessor
 * and plugin user decrypt outputs match the expected clear boolean result.
 */
export async function runBinaryEboolOperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: boolean;
  },
): Promise<void> {
  const { expectedResult } = params;
  const execution = await executeBinaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add8",
    resultMethodName: "resEbool",
  });
  await assertEboolResultMatchesExpected({
    ...execution,
    expectedResult,
  });
}

/**
 * Runs a binary euint32 operator E2E scenario and verifies both coprocessor and
 * plugin user decrypt outputs match the expected clear result.
 */
export async function runBinaryEuint32OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  const { expectedResult } = params;
  const execution = await executeBinaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add32",
    resultMethodName: "resEuint32",
  });
  await assertEuintResultMatchesExpected({
    ...execution,
    expectedResult,
    fhevmType: FhevmType.euint32,
  });
}

/**
 * Runs a scalar `euint32 x uint32 -> euint32` operator E2E scenario and verifies
 * both coprocessor and plugin decrypt outputs match the expected clear result.
 */
export async function runScalarEuint32Uint32OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runScalarEuintUintOperatorScenario({
    ...params,
    addOperandMethodName: "add32",
    resultMethodName: "resEuint32",
    fhevmType: FhevmType.euint32,
  });
}

/**
 * Runs a unary `euint32 -> euint32` operator E2E scenario and verifies both
 * coprocessor and plugin decrypt outputs match the expected clear result.
 */
export async function runUnaryEuint32OperatorScenario(
  params: UnaryEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runUnaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add32",
    resultMethodName: "resEuint32",
    fhevmType: FhevmType.euint32,
  });
}

/**
 * Runs an encrypted `select(ebool, euint32, euint32) -> euint32` E2E scenario
 * and verifies both coprocessor and plugin decrypt outputs match the expected
 * clear result.
 */
export async function runSelectEuint32OperatorScenario(
  params: SelectEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runSelectEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add32",
    resultMethodName: "resEuint32",
    fhevmType: FhevmType.euint32,
  });
}

/**
 * Runs a binary euint32 comparison E2E scenario and verifies both coprocessor
 * and plugin user decrypt outputs match the expected clear boolean result.
 */
export async function runBinaryEboolFromEuint32OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: boolean;
  },
): Promise<void> {
  const { expectedResult } = params;
  const execution = await executeBinaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add32",
    resultMethodName: "resEbool",
  });
  await assertEboolResultMatchesExpected({
    ...execution,
    expectedResult,
  });
}

/**
 * Runs a binary euint64 operator E2E scenario and verifies both coprocessor and
 * plugin user decrypt outputs match the expected clear result.
 */
export async function runBinaryEuint64OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  const { expectedResult } = params;
  const execution = await executeBinaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add64",
    resultMethodName: "resEuint64",
  });
  await assertEuintResultMatchesExpected({
    ...execution,
    expectedResult,
    fhevmType: FhevmType.euint64,
  });
}

/**
 * Runs a scalar `euint64 x uint64 -> euint64` operator E2E scenario and verifies
 * both coprocessor and plugin decrypt outputs match the expected clear result.
 */
export async function runScalarEuint64Uint64OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runScalarEuintUintOperatorScenario({
    ...params,
    addOperandMethodName: "add64",
    resultMethodName: "resEuint64",
    fhevmType: FhevmType.euint64,
  });
}

/**
 * Runs a unary `euint64 -> euint64` operator E2E scenario and verifies both
 * coprocessor and plugin decrypt outputs match the expected clear result.
 */
export async function runUnaryEuint64OperatorScenario(
  params: UnaryEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runUnaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add64",
    resultMethodName: "resEuint64",
    fhevmType: FhevmType.euint64,
  });
}

/**
 * Runs an encrypted `select(ebool, euint64, euint64) -> euint64` E2E scenario
 * and verifies both coprocessor and plugin decrypt outputs match the expected
 * clear result.
 */
export async function runSelectEuint64OperatorScenario(
  params: SelectEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  await runSelectEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add64",
    resultMethodName: "resEuint64",
    fhevmType: FhevmType.euint64,
  });
}

/**
 * Runs a binary euint64 comparison E2E scenario and verifies both coprocessor
 * and plugin user decrypt outputs match the expected clear boolean result.
 */
export async function runBinaryEboolFromEuint64OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly expectedResult: boolean;
  },
): Promise<void> {
  const { expectedResult } = params;
  const execution = await executeBinaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: "add64",
    resultMethodName: "resEbool",
  });
  await assertEboolResultMatchesExpected({
    ...execution,
    expectedResult,
  });
}
