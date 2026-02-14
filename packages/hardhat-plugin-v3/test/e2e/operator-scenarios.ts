import assert from "node:assert/strict";

import {
  FhevmType,
  MockRelayerEncryptedInput,
} from "@fhevm/mock-utils";
import { hexlify } from "ethers";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import {
  LOCAL_ACL_ADDRESS,
  setupMockInfrastructure,
} from "./mock-fhevm-infrastructure.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  deployInitializedE2EContract,
  getRequiredMethod,
  queryRequiredClearTextBigInt,
  type WaitableTransaction,
} from "./scenario-helpers.ts";
import { isRecord } from "./type-guards.ts";

type E2EFixtureNetworkConnection = Awaited<
  ReturnType<HardhatRuntimeEnvironment["network"]["connect"]>
>;

type DeployableE2EContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
};

type BinaryEuint8OperatorContract = DeployableE2EContract &
  Record<string, unknown> & {
    resEuint8(): Promise<string>;
  };

function assertIsWaitableTransaction(
  value: unknown,
): asserts value is WaitableTransaction {
  if (isRecord(value) === false) {
    throw new Error("Expected transaction response object");
  }

  const wait = value["wait"];
  if (typeof wait !== "function") {
    throw new Error("Expected transaction response wait() method");
  }
}

/**
 * Runs a binary euint8 operator E2E scenario and verifies both coprocessor and
 * plugin user decrypt outputs match the expected clear result.
 */
export async function runBinaryEuint8OperatorScenario(
  params: {
    readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
    readonly networkConnection: E2EFixtureNetworkConnection;
    readonly contractName: string;
    readonly operatorMethodName: string;
    readonly leftOperand: bigint;
    readonly rightOperand: bigint;
    readonly expectedResult: bigint;
  },
): Promise<void> {
  const {
    hardhatRuntimeEnvironment,
    networkConnection,
    contractName,
    operatorMethodName,
    leftOperand,
    rightOperand,
    expectedResult,
  } = params;
  const { alice, inputVerifier, coprocessor, relayerProvider } =
    await setupMockInfrastructure(networkConnection, "operator");

  const contractFactory = await networkConnection["ethers"].getContractFactory<
    [],
    BinaryEuint8OperatorContract
  >(contractName, alice);
  const { contract, contractAddress } = await deployInitializedE2EContract(
    hardhatRuntimeEnvironment,
    contractFactory,
    contractName,
  );

  const encryptedInputBuilder = new MockRelayerEncryptedInput(
    relayerProvider,
    31337,
    contractAddress,
    alice.address,
    LOCAL_ACL_ADDRESS,
    inputVerifier,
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
  assertIsWaitableTransaction(operatorTransactionCandidate);
  await operatorTransactionCandidate.wait();

  const readResultMethod = getRequiredMethod(contract, "resEuint8");
  const encryptedResultCandidate = await Promise.resolve(readResultMethod());
  if (typeof encryptedResultCandidate !== "string") {
    throw new Error("Expected operator result encrypted handle as hex string");
  }
  const encryptedResult = encryptedResultCandidate;
  const pluginDecryptedResult = await hardhatRuntimeEnvironment["fhevm"]
    .userDecryptEuint(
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
