import assert from "node:assert/strict";

import { ZeroHash } from "ethers";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import { asEncryptedInputBuilder } from "./encrypted-input-builder.ts";

type E2EConnectionWithSigners<SignerType> = {
  readonly ["ethers"]: {
    getSigners(): Promise<readonly SignerType[]>;
  };
};

/**
 * Returns the first signer from a network connection and throws when none exist.
 */
export async function getRequiredFirstSigner<SignerType>(
  networkConnection: E2EConnectionWithSigners<SignerType>,
): Promise<SignerType> {
  const signers = await networkConnection["ethers"].getSigners();
  const signer = signers[0];

  if (signer === undefined) {
    throw new Error("Expected at least one signer from network connection");
  }

  return signer;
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
