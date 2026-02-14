import assert from "node:assert/strict";

import {
  FhevmType,
  MockRelayerEncryptedInput,
} from "@fhevm/mock-utils";
import { hexlify } from "ethers";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import { defineBinaryEuint8OperatorE2ETest } from "./operator-test-definition.ts";
import {
  LOCAL_ACL_ADDRESS,
  setupMockInfrastructure,
} from "./mock-fhevm-infrastructure.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  deployInitializedE2EContract,
  getRequiredMethod,
  queryRequiredClearTextBigInt,
  waitForUnknownWaitableTransaction,
} from "./scenario-helpers.ts";

type E2EFixtureNetworkConnection = Awaited<
  ReturnType<HardhatRuntimeEnvironment["network"]["connect"]>
>;

type RemOperatorScenarioParams = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: E2EFixtureNetworkConnection;
  readonly contractName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: bigint;
};

type DeployableE2EContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
};

type RemOperatorContract = DeployableE2EContract &
  Record<string, unknown> & {
    resEuint8(): Promise<string>;
  };

async function runRemEuint8Uint8OperatorScenario(
  params: RemOperatorScenarioParams,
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
    RemOperatorContract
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

  const readResultMethod = getRequiredMethod(contract, "resEuint8");
  const encryptedResultCandidate = await Promise.resolve(readResultMethod());
  if (typeof encryptedResultCandidate !== "string") {
    throw new Error("Expected rem result encrypted handle as hex string");
  }

  const pluginDecryptedResult = await hardhatRuntimeEnvironment["fhevm"][
    "userDecryptEuint"
  ](
    FhevmType.euint8,
    encryptedResultCandidate,
    contractAddress,
    alice,
  );
  const clearResult = await queryRequiredClearTextBigInt(
    coprocessor,
    encryptedResultCandidate,
    "Expected decrypted clear text value",
  );

  assert.equal(clearResult, expectedResult);
  assert.equal(pluginDecryptedResult, expectedResult);
}

defineBinaryEuint8OperatorE2ETest({
  suiteName: "e2e operators rem_euint8_uint8",
  testName: "decrypts concrete clear result for encrypted euint8 % uint8",
  contractName: "TestOperatorRem",
  operatorMethodName: "rem_euint8_uint8",
  leftOperand: 44n,
  rightOperand: 40n,
  expectedResult: 4n,
  runScenario: runRemEuint8Uint8OperatorScenario,
});
