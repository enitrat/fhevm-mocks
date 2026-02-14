import assert from "node:assert/strict";

import { ZeroHash } from "ethers";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import { asEncryptedInputBuilder } from "./encrypted-input-builder.ts";

type SignerWithAddress = {
  readonly address: string;
};

type E2EConnectionWithSigners<SignerType extends SignerWithAddress> = {
  readonly ["ethers"]: {
    getSigners(): Promise<readonly SignerType[]>;
  };
};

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
  const encryptedInputBuilder = asEncryptedInputBuilder(
    hardhatRuntimeEnvironment["fhevm"].createEncryptedInput(
      contractAddress,
      userAddress,
    ),
    addMethodName,
  );
  const addValue = encryptedInputBuilder[addMethodName];
  addValue(value);

  const encryptedInput = await encryptedInputBuilder.encrypt();
  const handle = encryptedInput["handles"][0];

  if (handle === undefined) {
    throw new Error(missingHandleMessage);
  }

  assert.equal(encryptedInput["inputProof"], ZeroHash);

  return {
    handle,
    inputProof: encryptedInput["inputProof"],
  };
}
