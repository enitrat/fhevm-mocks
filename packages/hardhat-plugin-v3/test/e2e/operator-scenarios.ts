import assert from "node:assert/strict";

import {
  FhevmType,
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

type BinaryEboolOperatorContract = DeployableE2EContract &
  Record<string, unknown> & {
    resEbool(): Promise<string>;
  };

type BinaryOperatorContract =
  | BinaryEuint8OperatorContract
  | BinaryEuint32OperatorContract
  | BinaryEboolOperatorContract;

type BinaryOperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
};

type UnaryEuint8OperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
};

type SelectEuint8OperatorScenarioParams = {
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
    typeof resEbool !== "function"
  ) {
    throw new Error(
      "Expected operator contract resEuint8(), resEuint32(), or resEbool() method",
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

async function assertEuint8ResultMatchesExpected(
  params: {
    readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
    readonly contractAddress: string;
    readonly encryptedResult: string;
    readonly coprocessor: BinaryOperatorScenarioExecution["coprocessor"];
    readonly alice: BinaryOperatorScenarioExecution["alice"];
    readonly expectedResult: bigint;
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
  const pluginDecryptedResult = await hardhatRuntimeEnvironment["fhevm"][
    "userDecryptEuint"
  ](
    FhevmType.euint8,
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

async function assertEuint32ResultMatchesExpected(
  params: {
    readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
    readonly contractAddress: string;
    readonly encryptedResult: string;
    readonly coprocessor: BinaryOperatorScenarioExecution["coprocessor"];
    readonly alice: BinaryOperatorScenarioExecution["alice"];
    readonly expectedResult: bigint;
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
  const pluginDecryptedResult = await hardhatRuntimeEnvironment["fhevm"][
    "userDecryptEuint"
  ](
    FhevmType.euint32,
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

async function executeBinaryOperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly resultMethodName: "resEuint8" | "resEbool";
  },
): Promise<BinaryOperatorScenarioExecution> {
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    leftOperand,
    rightOperand,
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
  encryptedInputBuilder.add8(leftOperand);
  encryptedInputBuilder.add8(rightOperand);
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
  const execution = await executeBinaryOperatorScenario({
    ...params,
    resultMethodName: "resEuint8",
  });
  await assertEuint8ResultMatchesExpected({
    ...execution,
    expectedResult,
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
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    leftOperand,
    rightOperand,
    expectedResult,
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
  encryptedInputBuilder.add8(leftOperand);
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

  const encryptedResultCandidate = await readRequiredEncryptedResult(
    contract,
    "resEuint8",
    `Expected ${String(operatorMethodName)} result encrypted handle as hex string`,
  );

  await assertEuint8ResultMatchesExpected({
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult: encryptedResultCandidate,
    coprocessor,
    alice,
    expectedResult,
  });
}

/**
 * Runs a unary `euint8 -> euint8` operator E2E scenario and verifies both
 * coprocessor and plugin decrypt outputs match the expected clear result.
 */
export async function runUnaryEuint8OperatorScenario(
  params: UnaryEuint8OperatorScenarioParams & {
    readonly expectedResult: bigint;
  },
): Promise<void> {
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    operand,
    expectedResult,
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
  encryptedInputBuilder.add8(operand);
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
    "resEuint8",
    `Expected ${String(operatorMethodName)} result encrypted handle as hex string`,
  );

  await assertEuint8ResultMatchesExpected({
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult: encryptedResultCandidate,
    coprocessor,
    alice,
    expectedResult,
  });
}

/**
 * Runs an encrypted `select(ebool, euint8, euint8) -> euint8` E2E scenario and
 * verifies both coprocessor and plugin decrypt outputs match the expected clear
 * result.
 */
export async function runSelectEuint8OperatorScenario(
  params: SelectEuint8OperatorScenarioParams & {
    readonly expectedResult: bigint;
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
  encryptedInputBuilder.add8(ifTrueOperand);
  encryptedInputBuilder.add8(ifFalseOperand);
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
    "resEuint8",
    `Expected ${String(operatorMethodName)} result encrypted handle as hex string`,
  );

  await assertEuint8ResultMatchesExpected({
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult: encryptedResultCandidate,
    coprocessor,
    alice,
    expectedResult,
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
  const execution = await executeBinaryOperatorScenario({
    ...params,
    resultMethodName: "resEbool",
  });
  const pluginDecryptedResult = await execution["hardhatRuntimeEnvironment"][
    "fhevm"
  ].userDecryptEbool(
    execution["encryptedResult"],
    execution["contractAddress"],
    execution["alice"],
  );
  const clearResult = (await queryRequiredClearTextBigInt(
    execution["coprocessor"],
    execution["encryptedResult"],
    "Expected decrypted clear text value",
  )) === 1n;

  assert.equal(clearResult, expectedResult);
  assert.equal(pluginDecryptedResult, expectedResult);
}

async function executeBinaryEuint32OperatorScenario(
  params: BinaryOperatorScenarioParams & {
    readonly resultMethodName: "resEuint32" | "resEbool";
  },
): Promise<BinaryOperatorScenarioExecution> {
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    leftOperand,
    rightOperand,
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
  encryptedInputBuilder.add32(leftOperand);
  encryptedInputBuilder.add32(rightOperand);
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
  const execution = await executeBinaryEuint32OperatorScenario({
    ...params,
    resultMethodName: "resEuint32",
  });
  await assertEuint32ResultMatchesExpected({
    ...execution,
    expectedResult,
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
  const {
    networkConnection,
    contractName,
    operatorMethodName,
    leftOperand,
    rightOperand,
    expectedResult,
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
  encryptedInputBuilder.add32(leftOperand);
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

  const encryptedResultCandidate = await readRequiredEncryptedResult(
    contract,
    "resEuint32",
    `Expected ${String(operatorMethodName)} result encrypted handle as hex string`,
  );

  await assertEuint32ResultMatchesExpected({
    hardhatRuntimeEnvironment,
    contractAddress,
    encryptedResult: encryptedResultCandidate,
    coprocessor,
    alice,
    expectedResult,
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
  const execution = await executeBinaryEuint32OperatorScenario({
    ...params,
    resultMethodName: "resEbool",
  });
  const pluginDecryptedResult = await execution["hardhatRuntimeEnvironment"][
    "fhevm"
  ].userDecryptEbool(
    execution["encryptedResult"],
    execution["contractAddress"],
    execution["alice"],
  );
  const clearResult = (await queryRequiredClearTextBigInt(
    execution["coprocessor"],
    execution["encryptedResult"],
    "Expected decrypted clear text value",
  )) === 1n;

  assert.equal(clearResult, expectedResult);
  assert.equal(pluginDecryptedResult, expectedResult);
}
