import assert from "node:assert/strict";

import { ZeroHash } from "ethers";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import { asEncryptedInputBuilder } from "./encrypted-input-builder.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";

type SignerWithAddress = {
  readonly address: string;
};

type E2EConnectionWithSigners<SignerType extends SignerWithAddress> = {
  readonly ["ethers"]: {
    getSigners(): Promise<readonly SignerType[]>;
  };
};

type EncryptedHandleInputs = {
  readonly handles: readonly string[];
  readonly inputProof: string;
};

type UnknownFunction = (...args: readonly unknown[]) => unknown;

/**
 * Minimal transaction response contract methods return in E2E tests.
 */
export type WaitableTransaction = {
  wait(): Promise<unknown>;
};

/**
 * Returns a required method from an object and throws when the member is missing
 * or not callable.
 */
export function getRequiredMethod<
  ObjectType extends object,
  MethodName extends keyof ObjectType,
>(
  value: ObjectType,
  methodName: MethodName,
): ObjectType[MethodName] & UnknownFunction {
  const method = value[methodName];
  if (typeof method !== "function") {
    throw new Error(`Expected method ${String(methodName)}`);
  }

  return method as ObjectType[MethodName] & UnknownFunction;
}

/**
 * Awaits a transaction promise and waits for its receipt.
 */
export async function waitForWaitableTransaction(
  transactionPromise: Promise<WaitableTransaction>,
): Promise<void> {
  const transaction = await transactionPromise;
  await transaction.wait();
}

type DeployableE2EContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
};

type DeployableE2EContractFactory<ContractType extends DeployableE2EContract> = {
  deploy(): Promise<ContractType>;
};

/**
 * Deploys an E2E fixture contract and asserts that the plugin initialized its
 * coprocessor metadata.
 */
export async function deployInitializedE2EContract<
  ContractType extends DeployableE2EContract,
>(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  contractFactory: DeployableE2EContractFactory<ContractType>,
  contractName: string,
): Promise<{
  readonly contract: ContractType;
  readonly contractAddress: string;
}> {
  const contract = await contractFactory.deploy();
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
    contractAddress,
    contractName,
  );

  return {
    contract,
    contractAddress,
  };
}

/**
 * Returns the signer at a given index and throws when it does not exist.
 */
export async function getRequiredSignerAtIndex<SignerType extends SignerWithAddress>(
  networkConnection: E2EConnectionWithSigners<SignerType>,
  index: number,
): Promise<SignerType> {
  assert.equal(Number.isInteger(index), true, "Expected signer index to be an integer");
  assert.equal(index >= 0, true, "Expected signer index to be non-negative");

  const signers = await networkConnection["ethers"].getSigners();
  const signer = signers[index];

  if (signer === undefined) {
    throw new Error(`Expected signer at index ${index} from network connection`);
  }

  return signer;
}

/**
 * Returns the first signer from a network connection and throws when none exist.
 */
export async function getRequiredFirstSigner<SignerType extends SignerWithAddress>(
  networkConnection: E2EConnectionWithSigners<SignerType>,
): Promise<SignerType> {
  return getRequiredSignerAtIndex(networkConnection, 0);
}

async function encryptHandleInputs<AddMethodName extends string>(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  contractAddress: string,
  userAddress: string,
  addMethodName: AddMethodName,
  values: readonly number[],
): Promise<EncryptedHandleInputs> {
  const encryptedInputBuilder = asEncryptedInputBuilder(
    hardhatRuntimeEnvironment["fhevm"].createEncryptedInput(
      contractAddress,
      userAddress,
    ),
    addMethodName,
  );
  const addValue = encryptedInputBuilder[addMethodName];
  for (const value of values) {
    addValue(value);
  }

  const encryptedInput = await encryptedInputBuilder.encrypt();
  assert.equal(encryptedInput["inputProof"], ZeroHash);

  return {
    handles: encryptedInput["handles"],
    inputProof: encryptedInput["inputProof"],
  };
}

/**
 * Creates and encrypts a single input handle, asserting the mock proof default.
 */
export async function encryptSingleHandleInput<AddMethodName extends string>(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  contractAddress: string,
  userAddress: string,
  addMethodName: AddMethodName,
  value: number,
  missingHandleMessage: string,
): Promise<{
  readonly handle: string;
  readonly inputProof: string;
}> {
  const encryptedInput = await encryptHandleInputs(
    hardhatRuntimeEnvironment,
    contractAddress,
    userAddress,
    addMethodName,
    [value],
  );
  const handle = getRequiredArrayValue(
    encryptedInput["handles"],
    0,
    missingHandleMessage,
  );

  return {
    handle,
    inputProof: encryptedInput["inputProof"],
  };
}

/**
 * Creates and encrypts two input handles, asserting the mock proof default.
 */
export async function encryptTwoHandleInputs<AddMethodName extends string>(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  contractAddress: string,
  userAddress: string,
  addMethodName: AddMethodName,
  firstValue: number,
  secondValue: number,
  missingFirstHandleMessage: string,
  missingSecondHandleMessage: string,
): Promise<{
  readonly firstHandle: string;
  readonly secondHandle: string;
  readonly inputProof: string;
}> {
  const encryptedInput = await encryptHandleInputs(
    hardhatRuntimeEnvironment,
    contractAddress,
    userAddress,
    addMethodName,
    [firstValue, secondValue],
  );

  return {
    firstHandle: getRequiredArrayValue(
      encryptedInput["handles"],
      0,
      missingFirstHandleMessage,
    ),
    secondHandle: getRequiredArrayValue(
      encryptedInput["handles"],
      1,
      missingSecondHandleMessage,
    ),
    inputProof: encryptedInput["inputProof"],
  };
}
