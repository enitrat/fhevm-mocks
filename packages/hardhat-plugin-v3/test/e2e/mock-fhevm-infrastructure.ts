import assert from "node:assert/strict";

import {
  FhevmDBMap,
  MockCoprocessor,
  minimalProviderSend,
  setInitializableStorage,
  setOwnableStorage,
  type MinimalProvider,
} from "@fhevm/mock-utils";
import aclArtifactJson from "@fhevm/host-contracts/artifacts/contracts/ACL.sol/ACL.json" with { type: "json" };
import fhevmExecutorArtifactJson from "@fhevm/host-contracts/artifacts/contracts/FHEVMExecutor.sol/FHEVMExecutor.json" with { type: "json" };
import hcuLimitArtifactJson from "@fhevm/host-contracts/artifacts/contracts/HCULimit.sol/HCULimit.json" with { type: "json" };
import inputVerifierArtifactJson from "@fhevm/host-contracts/artifacts/contracts/InputVerifier.sol/InputVerifier.json" with { type: "json" };
import { Contract, isAddress } from "ethers";
import type { InterfaceAbi } from "ethers";

import { setActiveMockCoprocessor } from "../../src/testing.ts";
import type { E2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  getRequiredFirstSigner,
  waitForUnknownWaitableTransaction,
} from "./scenario-helpers.ts";
import { isRecord } from "../../src/internal/type-guards.ts";

/**
 * ACL address expected by the local FHEVM executor fixture bytecode.
 */
export const LOCAL_ACL_ADDRESS =
  "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D" as const;
/**
 * Chain ID used by the local Hardhat fixture network.
 */
export const LOCAL_CHAIN_ID = 31337 as const;
const LOCAL_COPROCESSOR_ADDRESS =
  "0xe3a9105a3a932253A70F126eb1E3b589C643dD24" as const;
const GATEWAY_CHAIN_ID = 10901;
const INPUT_VERIFICATION_ADDRESS =
  "0x812b06e1CDCE800494b79fFE4f925A504a9A9810" as const;

type ContractArtifact = {
  readonly abi: InterfaceAbi;
  readonly deployedBytecode: string;
};

type JsonRpcRequestArguments = {
  readonly method: string;
  readonly params?: readonly unknown[];
};

type ContractMethod = (...args: unknown[]) => Promise<unknown>;

type SignerType = Awaited<
  ReturnType<E2EFixtureNetworkConnection["ethers"]["getSigners"]>
>[number];

type CoprocessorType = Awaited<ReturnType<typeof MockCoprocessor.create>>;

/**
 * Mock infrastructure components required by E2E scenarios.
 */
export type FhevmMockInfrastructure = {
  readonly alice: SignerType;
  readonly provider: MinimalProvider;
  readonly coprocessor: CoprocessorType;
};

function asContractArtifact(value: unknown, label: string): ContractArtifact {
  if (isRecord(value) === false) {
    throw new Error(`Expected ${label} artifact object`);
  }

  const abi = value["abi"];
  const deployedBytecode = value["deployedBytecode"];

  if (Array.isArray(abi) === false) {
    throw new Error(`Expected ${label} artifact ABI array`);
  }

  if (typeof deployedBytecode !== "string") {
    throw new Error(`Expected ${label} artifact deployedBytecode string`);
  }

  return {
    // SAFETY: The artifact ABI is validated as an array just above and
    // `ContractArtifact` expects `InterfaceAbi` for this field.
    abi: abi as InterfaceAbi,
    deployedBytecode,
  };
}

function asMinimalProvider(value: unknown): MinimalProvider {
  if (isRecord(value) === false) {
    throw new Error("Expected network provider object");
  }

  const request = value["request"];
  if (typeof request !== "function") {
    throw new Error("Expected network provider.request(...) method");
  }

  return {
    request: async (args: JsonRpcRequestArguments): Promise<unknown> =>
      request.call(value, args),
  };
}

function getRequiredContractMethod(
  contract: Contract,
  methodName: string,
): ContractMethod {
  const method = contract[methodName];
  if (typeof method !== "function") {
    throw new Error(`Expected contract method ${methodName}`);
  }

  // SAFETY: The runtime guard ensures `method` is callable; this cast narrows
  // the ethers index-signature result to the local callable contract method shape.
  return method as unknown as ContractMethod;
}

async function callRequiredAddressMethod(
  contract: Contract,
  methodName: string,
  label: string,
): Promise<`0x${string}`> {
  const method = getRequiredContractMethod(contract, methodName);
  const value = await method();
  assertIsAddress(value, label);
  return value;
}

function assertIsAddress(
  value: unknown,
  label: string,
): asserts value is `0x${string}` {
  if (typeof value !== "string" || isAddress(value) === false) {
    throw new Error(`Expected ${label} to be an address`);
  }
}

/**
 * Boots the local mock FHEVM contracts and coprocessor for an E2E scenario.
 */
export async function setupMockInfrastructure(
  networkConnection: E2EFixtureNetworkConnection,
): Promise<FhevmMockInfrastructure> {
  const alice = await getRequiredFirstSigner(networkConnection);
  const provider = asMinimalProvider(networkConnection["provider"]);

  const aclArtifact = asContractArtifact(aclArtifactJson, "ACL");
  const fhevmExecutorArtifact = asContractArtifact(
    fhevmExecutorArtifactJson,
    "FHEVMExecutor",
  );
  const hcuLimitArtifact = asContractArtifact(hcuLimitArtifactJson, "HCULimit");
  const inputVerifierArtifact = asContractArtifact(
    inputVerifierArtifactJson,
    "InputVerifier",
  );

  await minimalProviderSend(provider, "hardhat_setCode", [
    LOCAL_COPROCESSOR_ADDRESS,
    fhevmExecutorArtifact["deployedBytecode"],
  ]);

  const fhevmExecutorContract = new Contract(
    LOCAL_COPROCESSOR_ADDRESS,
    fhevmExecutorArtifact["abi"],
    alice,
  );

  const aclAddress = await callRequiredAddressMethod(
    fhevmExecutorContract,
    "getACLAddress",
    "FHEVMExecutor.getACLAddress()",
  );
  assert.equal(aclAddress, LOCAL_ACL_ADDRESS);

  const inputVerifierAddress = await callRequiredAddressMethod(
    fhevmExecutorContract,
    "getInputVerifierAddress",
    "FHEVMExecutor.getInputVerifierAddress()",
  );

  const hcuLimitAddress = await callRequiredAddressMethod(
    fhevmExecutorContract,
    "getHCULimitAddress",
    "FHEVMExecutor.getHCULimitAddress()",
  );

  await minimalProviderSend(provider, "hardhat_setCode", [
    LOCAL_ACL_ADDRESS,
    aclArtifact["deployedBytecode"],
  ]);
  await minimalProviderSend(provider, "hardhat_setCode", [
    inputVerifierAddress,
    inputVerifierArtifact["deployedBytecode"],
  ]);
  await minimalProviderSend(provider, "hardhat_setCode", [
    hcuLimitAddress,
    hcuLimitArtifact["deployedBytecode"],
  ]);

  await setOwnableStorage(provider, LOCAL_ACL_ADDRESS, alice.address);
  await setInitializableStorage(provider, inputVerifierAddress, {
    initialized: 1n,
    initializing: false,
  });

  const inputVerifierContract = new Contract(
    inputVerifierAddress,
    inputVerifierArtifact["abi"],
    alice,
  );
  const initializeFromEmptyProxy = getRequiredContractMethod(
    inputVerifierContract,
    "initializeFromEmptyProxy",
  );
  const initializeTransaction = await initializeFromEmptyProxy(
    INPUT_VERIFICATION_ADDRESS,
    GATEWAY_CHAIN_ID,
    [alice.address],
    1,
  );
  await waitForUnknownWaitableTransaction(
    initializeTransaction,
    "InputVerifier.initializeFromEmptyProxy() transaction response",
  );

  const db = new FhevmDBMap();
  await db.init(0);

  const coprocessor = await MockCoprocessor.create(
    networkConnection["ethers"]["provider"],
    {
      coprocessorContractAddress: LOCAL_COPROCESSOR_ADDRESS,
      coprocessorSigners: [alice],
      inputVerifierContractAddress: inputVerifierAddress,
      db,
    },
  );
  setActiveMockCoprocessor(coprocessor);

  return {
    alice,
    provider,
    coprocessor,
  };
}
