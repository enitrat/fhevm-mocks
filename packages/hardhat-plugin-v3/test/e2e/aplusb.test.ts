import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  contracts,
  FhevmDBMap,
  FhevmHandle,
  MockCoprocessor,
  MockRelayerEncryptedInput,
  minimalProviderSend,
  relayer,
  setInitializableStorage,
  setOwnableStorage,
  type MinimalProvider,
} from "@fhevm/mock-utils";
import aclArtifactJson from "@fhevm/host-contracts/artifacts/contracts/ACL.sol/ACL.json" with { type: "json" };
import fhevmExecutorArtifactJson from "@fhevm/host-contracts/artifacts/contracts/FHEVMExecutor.sol/FHEVMExecutor.json" with { type: "json" };
import hcuLimitArtifactJson from "@fhevm/host-contracts/artifacts/contracts/HCULimit.sol/HCULimit.json" with { type: "json" };
import inputVerifierArtifactJson from "@fhevm/host-contracts/artifacts/contracts/InputVerifier.sol/InputVerifier.json" with { type: "json" };
import { Contract, getBytes, hexlify, isAddress } from "ethers";
import type { InterfaceAbi } from "ethers";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  deployInitializedE2EContract,
  getRequiredFirstSigner,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";
import { isRecord } from "./type-guards.ts";

const LOCAL_ACL_ADDRESS = "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D" as const;
const LOCAL_COPROCESSOR_ADDRESS = "0xe3a9105a3a932253A70F126eb1E3b589C643dD24" as const;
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

type APlusBContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  setA(inputA: string, inputProof: string): Promise<WaitableTransaction>;
  setB(inputB: string, inputProof: string): Promise<WaitableTransaction>;
  computeAPlusB(): Promise<WaitableTransaction>;
  aplusb(): Promise<string>;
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

  return method as unknown as ContractMethod;
}

function getRequiredAPlusBMethod<MethodName extends keyof APlusBContract>(
  contract: APlusBContract,
  methodName: MethodName,
): APlusBContract[MethodName] {
  const method = contract[methodName];
  if (typeof method !== "function") {
    throw new Error(`Expected method ${methodName}`);
  }

  return method;
}

function assertWaitableTransaction(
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

function assertIsAddress(value: unknown, label: string): asserts value is `0x${string}` {
  if (typeof value !== "string" || isAddress(value) === false) {
    throw new Error(`Expected ${label} to be an address`);
  }
}

describe("e2e AplusB", () => {
  it("decrypts uint8 add result as 80 + 123 = 203", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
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

        const getACLAddress = getRequiredContractMethod(
          fhevmExecutorContract,
          "getACLAddress",
        );
        const aclAddress = await getACLAddress();
        assertIsAddress(aclAddress, "FHEVMExecutor.getACLAddress()");
        assert.equal(aclAddress, LOCAL_ACL_ADDRESS);

        const getInputVerifierAddress = getRequiredContractMethod(
          fhevmExecutorContract,
          "getInputVerifierAddress",
        );
        const inputVerifierAddressValue = await getInputVerifierAddress();
        assertIsAddress(
          inputVerifierAddressValue,
          "FHEVMExecutor.getInputVerifierAddress()",
        );
        const inputVerifierAddress = inputVerifierAddressValue;

        const getHCULimitAddress = getRequiredContractMethod(
          fhevmExecutorContract,
          "getHCULimitAddress",
        );
        const hcuLimitAddressValue = await getHCULimitAddress();
        assertIsAddress(hcuLimitAddressValue, "FHEVMExecutor.getHCULimitAddress()");
        const hcuLimitAddress = hcuLimitAddressValue;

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
        assertWaitableTransaction(initializeTransaction);
        await initializeTransaction.wait();

        const inputVerifier = await contracts.InputVerifier.create(
          networkConnection["ethers"]["provider"],
          inputVerifierAddress,
          undefined,
          {
            signers: [alice],
          },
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

        const relayerProvider: MinimalProvider = {
          request: async (request): Promise<unknown> => {
            if (request.method !== relayer.RELAYER_V1_INPUT_PROOF) {
              throw new Error(
                `Unsupported relayer method ${request.method} in APlusB E2E harness`,
              );
            }

            const params = request.params;
            if (Array.isArray(params) === false) {
              throw new Error("Expected relayer input-proof params array");
            }

            const payload = params[0];
            relayer.assertIsMockRelayerV1InputProofPayload(payload);

            const contractChainId = Number(BigInt(payload["contractChainId"]));
            const handlesBytes32List = FhevmHandle.computeHandles(
              getBytes(payload["ciphertextWithInputVerification"]),
              payload["mockData"]["fhevmTypes"],
              payload["mockData"]["aclContractAddress"],
              contractChainId,
              0,
            );

            const response = await coprocessor.computeCoprocessorSignatures(
              handlesBytes32List,
              contractChainId,
              payload["contractAddress"],
              payload["userAddress"],
              payload["extraData"],
            );

            for (let index = 0; index < response["handles"].length; index += 1) {
              const handle = getRequiredArrayValue(
                response["handles"],
                index,
                "Expected coprocessor response handle",
              );
              const clearTextValue = getRequiredArrayValue(
                payload["mockData"]["clearTextValuesBigIntHex"],
                index,
                "Expected clear text value for handle",
              );
              const metadata = getRequiredArrayValue(
                payload["mockData"]["metadatas"],
                index,
                "Expected metadata for handle",
              );

              await coprocessor.insertHandleBytes32(
                `0x${handle}`,
                clearTextValue,
                metadata,
              );
            }

            return response;
          },
        };

        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          APlusBContract
        >("APlusB", alice);
        const { contract, contractAddress } = await deployInitializedE2EContract(
          hardhatRuntimeEnvironment,
          contractFactory,
          "APlusB",
        );

        const encryptedInputA = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInputA.add8(80n);
        const encryptedValuesA = await encryptedInputA.encrypt();
        const handleA = getRequiredArrayValue(
          encryptedValuesA["handles"],
          0,
          "Expected first encrypted handle for A input",
        );

        const setA = getRequiredAPlusBMethod(contract, "setA");
        await waitForWaitableTransaction(
          setA(hexlify(handleA), hexlify(encryptedValuesA["inputProof"])),
        );

        const encryptedInputB = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInputB.add8(123n);
        const encryptedValuesB = await encryptedInputB.encrypt();
        const handleB = getRequiredArrayValue(
          encryptedValuesB["handles"],
          0,
          "Expected first encrypted handle for B input",
        );

        const setB = getRequiredAPlusBMethod(contract, "setB");
        await waitForWaitableTransaction(
          setB(hexlify(handleB), hexlify(encryptedValuesB["inputProof"])),
        );

        const computeAPlusB = getRequiredAPlusBMethod(contract, "computeAPlusB");
        await waitForWaitableTransaction(computeAPlusB());

        const aplusb = getRequiredAPlusBMethod(contract, "aplusb");
        const encryptedAPlusB = await aplusb();
        const clearTextValues = await coprocessor.queryHandlesBytes32AsHex([
          encryptedAPlusB,
        ]);
        const clearResultHex = getRequiredArrayValue(
          clearTextValues,
          0,
          "Expected decrypted clear text value for encrypted A + B",
        );
        const clearResult = BigInt(clearResultHex);

        assert.equal(clearResult, 203n);
      },
    );
  });
});
