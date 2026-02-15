import assert from "node:assert/strict";

import type { MockCoprocessor } from "@fhevm/mock-utils";

import { getActiveMockCoprocessor } from "../../src/testing.ts";
import { isRecord } from "../../src/internal/type-guards.ts";

type SignerWithAddress = {
  readonly address: string;
};

type E2EConnectionWithSigners<SignerType extends SignerWithAddress> = {
  readonly ["ethers"]: {
    getSigners(): Promise<readonly SignerType[]>;
  };
};

type E2EConnectionWithFhevm = {
  readonly ["fhevm"]: {
    assertCoprocessorInitialized(
      contractAddress: string,
      contractName?: string,
    ): Promise<void>;
  };
};

type E2ECoprocessorHandleReader = {
  queryHandlesBytes32AsHex(handles: readonly string[]): Promise<readonly string[]>;
};

type UnknownFunction = (...args: readonly unknown[]) => unknown;

/**
 * Minimal transaction response contract methods return in E2E tests.
 */
export type WaitableTransaction = {
  wait(): Promise<unknown>;
};

/**
 * Asserts an unknown value is a transaction response with a wait() method.
 */
export function assertIsWaitableTransaction(
  value: unknown,
  label = "transaction response",
): asserts value is WaitableTransaction {
  if (isRecord(value) === false) {
    throw new Error(`Expected ${label} object`);
  }

  const wait = value["wait"];
  if (typeof wait !== "function") {
    throw new Error(`Expected ${label} wait() method`);
  }
}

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

  // SAFETY: The runtime guard above proves the indexed member is callable;
  // this narrows it to a function while preserving the original member type.
  return method as ObjectType[MethodName] & UnknownFunction;
}

/**
 * Awaits a transaction promise and waits for its receipt.
 */
export async function waitForWaitableTransaction(
  transactionPromise: Promise<WaitableTransaction>,
): Promise<void> {
  await waitForWaitableTransactionReceipt(transactionPromise);
}

/**
 * Awaits a transaction promise and returns the mined receipt.
 */
export async function waitForWaitableTransactionReceipt(
  transactionPromise: Promise<WaitableTransaction>,
): Promise<unknown> {
  const transaction = await transactionPromise;
  return transaction.wait();
}

/**
 * Awaits the receipt for an unknown transaction response value.
 */
export async function waitForUnknownWaitableTransaction(
  transactionCandidate: unknown,
  label = "transaction response",
): Promise<void> {
  assertIsWaitableTransaction(transactionCandidate, label);
  await transactionCandidate.wait();
}

/**
 * Queries a single encrypted handle from the mock coprocessor and returns the
 * required clear text value.
 */
async function queryRequiredClearTextHex(
  coprocessor: E2ECoprocessorHandleReader,
  encryptedHandle: string,
  missingValueMessage: string,
): Promise<string> {
  const clearTextValues = await coprocessor.queryHandlesBytes32AsHex([
    encryptedHandle,
  ]);
  const clearTextValue = clearTextValues[0];

  if (clearTextValue === undefined) {
    throw new Error(missingValueMessage);
  }

  return clearTextValue;
}

/**
 * Queries a single encrypted handle from the mock coprocessor and parses the
 * required clear text value as bigint.
 */
export async function queryRequiredClearTextBigInt(
  coprocessor: E2ECoprocessorHandleReader,
  encryptedHandle: string,
  missingValueMessage: string,
): Promise<bigint> {
  const clearTextValue = await queryRequiredClearTextHex(
    coprocessor,
    encryptedHandle,
    missingValueMessage,
  );

  return BigInt(clearTextValue);
}

/**
 * Minimal deployable contract interface used by E2E fixture helpers.
 */
export type DeployableE2EContract = {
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
  networkConnection: E2EConnectionWithFhevm,
  contractFactory: DeployableE2EContractFactory<ContractType>,
  contractName: string,
): Promise<{
  readonly contract: ContractType;
  readonly contractAddress: string;
}> {
  const contract = await contractFactory.deploy();
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  await networkConnection["fhevm"].assertCoprocessorInitialized(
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

/**
 * Returns the active mock coprocessor and throws when it is not initialized.
 */
export function getRequiredActiveMockCoprocessor(): MockCoprocessor {
  const activeMockCoprocessor = getActiveMockCoprocessor();

  if (activeMockCoprocessor === undefined) {
    throw new Error(
      "Expected active mock coprocessor. Ensure the network connection was created through the plugin.",
    );
  }

  return activeMockCoprocessor;
}
