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
import { isRecord } from "../../src/internal/type-guards.ts";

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
type BinaryOperatorScenarioParamsWithExpectedResult<ExpectedResult> =
  BinaryOperatorScenarioParams & {
    readonly expectedResult: ExpectedResult;
  };
type UnaryEuintOperatorScenarioParamsWithExpectedResult =
  UnaryEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
  };
type SelectEuintOperatorScenarioParamsWithExpectedResult =
  SelectEuintOperatorScenarioParams & {
    readonly expectedResult: bigint;
  };

type EuintOperatorTypeConfig = {
  readonly addOperandMethodName: EuintInputMethodName;
  readonly resultMethodName: EuintResultMethodName;
  readonly fhevmType: FhevmTypeEuint;
};

type EuintOperatorType = "euint8" | "euint32" | "euint64";

type EboolOperatorTypeConfig = {
  readonly addOperandMethodName: EuintInputMethodName;
};

type BinaryEuintOperatorScenarioParams =
  BinaryOperatorScenarioParamsWithExpectedResult<bigint> & {
    readonly operatorType: EuintOperatorType;
  };

type BinaryEboolOperatorScenarioParams =
  BinaryOperatorScenarioParamsWithExpectedResult<boolean> & {
    readonly operatorType: EuintOperatorType;
  };

type UnaryEuintOperatorScenarioParamsByType =
  UnaryEuintOperatorScenarioParamsWithExpectedResult & {
    readonly operatorType: EuintOperatorType;
  };

type SelectEuintOperatorScenarioParamsByType =
  SelectEuintOperatorScenarioParamsWithExpectedResult & {
    readonly operatorType: EuintOperatorType;
  };

const EUINT_OPERATOR_TYPE_CONFIGS: Readonly<
  Record<EuintOperatorType, EuintOperatorTypeConfig>
> = {
  euint8: {
    addOperandMethodName: "add8",
    resultMethodName: "resEuint8",
    fhevmType: FhevmType.euint8,
  },
  euint32: {
    addOperandMethodName: "add32",
    resultMethodName: "resEuint32",
    fhevmType: FhevmType.euint32,
  },
  euint64: {
    addOperandMethodName: "add64",
    resultMethodName: "resEuint64",
    fhevmType: FhevmType.euint64,
  },
};

const EBOOL_OPERATOR_TYPE_CONFIGS: Readonly<
  Record<EuintOperatorType, EboolOperatorTypeConfig>
> = {
  euint8: {
    addOperandMethodName: "add8",
  },
  euint32: {
    addOperandMethodName: "add32",
  },
  euint64: {
    addOperandMethodName: "add64",
  },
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

async function runScalarEuintUintOperatorScenarioWithTypeConfig(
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

async function runBinaryEuintOperatorScenarioForType(
  params: BinaryOperatorScenarioParamsWithExpectedResult<bigint>,
  typeConfig: EuintOperatorTypeConfig,
): Promise<void> {
  const execution = await executeBinaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: typeConfig["addOperandMethodName"],
    resultMethodName: typeConfig["resultMethodName"],
  });

  await assertEuintResultMatchesExpected({
    ...execution,
    expectedResult: params["expectedResult"],
    fhevmType: typeConfig["fhevmType"],
  });
}

async function runBinaryEboolOperatorScenarioForType(
  params: BinaryOperatorScenarioParamsWithExpectedResult<boolean>,
  typeConfig: EboolOperatorTypeConfig,
): Promise<void> {
  const execution = await executeBinaryEuintOperatorScenario({
    ...params,
    addOperandMethodName: typeConfig["addOperandMethodName"],
    resultMethodName: "resEbool",
  });

  await assertEboolResultMatchesExpected({
    ...execution,
    expectedResult: params["expectedResult"],
  });
}

async function runScalarEuintOperatorScenarioForType(
  params: BinaryOperatorScenarioParamsWithExpectedResult<bigint>,
  typeConfig: EuintOperatorTypeConfig,
): Promise<void> {
  await runScalarEuintUintOperatorScenarioWithTypeConfig({
    ...params,
    addOperandMethodName: typeConfig["addOperandMethodName"],
    resultMethodName: typeConfig["resultMethodName"],
    fhevmType: typeConfig["fhevmType"],
  });
}

async function runUnaryEuintOperatorScenarioWithTypeConfig(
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

async function runSelectEuintOperatorScenarioWithTypeConfig(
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

async function runUnaryEuintOperatorScenarioForType(
  params: UnaryEuintOperatorScenarioParamsWithExpectedResult,
  typeConfig: EuintOperatorTypeConfig,
): Promise<void> {
  await runUnaryEuintOperatorScenarioWithTypeConfig({
    ...params,
    addOperandMethodName: typeConfig["addOperandMethodName"],
    resultMethodName: typeConfig["resultMethodName"],
    fhevmType: typeConfig["fhevmType"],
  });
}

async function runSelectEuintOperatorScenarioForType(
  params: SelectEuintOperatorScenarioParamsWithExpectedResult,
  typeConfig: EuintOperatorTypeConfig,
): Promise<void> {
  await runSelectEuintOperatorScenarioWithTypeConfig({
    ...params,
    addOperandMethodName: typeConfig["addOperandMethodName"],
    resultMethodName: typeConfig["resultMethodName"],
    fhevmType: typeConfig["fhevmType"],
  });
}

export async function runBinaryEuintOperatorScenario(
  params: BinaryEuintOperatorScenarioParams,
): Promise<void> {
  const typeConfig = EUINT_OPERATOR_TYPE_CONFIGS[params["operatorType"]];
  await runBinaryEuintOperatorScenarioForType(params, typeConfig);
}

export async function runScalarEuintUintOperatorScenario(
  params: BinaryEuintOperatorScenarioParams,
): Promise<void> {
  const typeConfig = EUINT_OPERATOR_TYPE_CONFIGS[params["operatorType"]];
  await runScalarEuintOperatorScenarioForType(params, typeConfig);
}

export async function runUnaryEuintOperatorScenario(
  params: UnaryEuintOperatorScenarioParamsByType,
): Promise<void> {
  const typeConfig = EUINT_OPERATOR_TYPE_CONFIGS[params["operatorType"]];
  await runUnaryEuintOperatorScenarioForType(params, typeConfig);
}

export async function runSelectEuintOperatorScenario(
  params: SelectEuintOperatorScenarioParamsByType,
): Promise<void> {
  const typeConfig = EUINT_OPERATOR_TYPE_CONFIGS[params["operatorType"]];
  await runSelectEuintOperatorScenarioForType(params, typeConfig);
}

export async function runBinaryEboolOperatorScenario(
  params: BinaryEboolOperatorScenarioParams,
): Promise<void> {
  const typeConfig = EBOOL_OPERATOR_TYPE_CONFIGS[params["operatorType"]];
  await runBinaryEboolOperatorScenarioForType(params, typeConfig);
}
