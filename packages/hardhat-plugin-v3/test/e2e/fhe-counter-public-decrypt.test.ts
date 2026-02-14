import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  FhevmType,
  MockRelayerEncryptedInput,
  minimalProviderSend,
  relayer,
} from "@fhevm/mock-utils";
import { AbiCoder, ZeroHash, getAddress, hexlify } from "ethers";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  LOCAL_ACL_ADDRESS,
  setupMockInfrastructure,
} from "./mock-fhevm-infrastructure.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  deployInitializedE2EContract,
  getRequiredMethod,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";
import { isRecord } from "./type-guards.ts";

type FHECounterPublicDecryptContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  increment(inputEuint32: string, inputProof: string): Promise<WaitableTransaction>;
  getCount(): Promise<string>;
};

type RelayerPublicDecryptResponse = {
  readonly decrypted_value: string;
  readonly signatures: readonly unknown[];
};

function assertIsRelayerPublicDecryptResponse(
  value: unknown,
): asserts value is RelayerPublicDecryptResponse {
  if (isRecord(value) === false) {
    throw new Error("Expected relayer public decrypt response object");
  }

  const decryptedValue = value["decrypted_value"];
  const signatures = value["signatures"];

  if (typeof decryptedValue !== "string") {
    throw new Error("Expected relayer public decrypt response decrypted_value");
  }

  if (Array.isArray(signatures) === false) {
    throw new Error("Expected relayer public decrypt response signatures array");
  }
}

describe("e2e FHECounterPublicDecrypt", () => {
  it("verifies encrypted uint32 increment result as 123 via coprocessor query and exercises public decrypt plugin paths", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const { alice, inputVerifier, coprocessor, provider, relayerProvider } =
          await setupMockInfrastructure(networkConnection, "FHECounterPublicDecrypt");

        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          FHECounterPublicDecryptContract
        >("FHECounterPublicDecrypt", alice);
        const { contract, contractAddress } = await deployInitializedE2EContract(
          hardhatRuntimeEnvironment,
          contractFactory,
          "FHECounterPublicDecrypt",
        );

        const encryptedCountBeforeIncrement = await contract.getCount();
        assert.equal(encryptedCountBeforeIncrement, ZeroHash);

        const encryptedInput = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInput.add32(123n);
        const encryptedValues = await encryptedInput.encrypt();
        const encryptedHandle = getRequiredArrayValue(
          encryptedValues["handles"],
          0,
          "Expected first encrypted handle for counter increment",
        );

        const increment = getRequiredMethod(contract, "increment");
        await waitForWaitableTransaction(
          increment(hexlify(encryptedHandle), hexlify(encryptedValues["inputProof"])),
        );

        const getCount = getRequiredMethod(contract, "getCount");
        const encryptedCountAfterIncrement = await getCount();
        const clearCountHexList = await coprocessor.queryHandlesBytes32AsHex([
          encryptedCountAfterIncrement,
        ]);
        const clearCountHex = getRequiredArrayValue(
          clearCountHexList,
          0,
          "Expected clear text value for encrypted counter",
        );
        const clearCount = BigInt(clearCountHex);
        const publicDecryptEuintResult = await hardhatRuntimeEnvironment[
          "fhevm"
        ].publicDecryptEuint(FhevmType.euint32, encryptedCountAfterIncrement);
        const publicDecryptResult = await hardhatRuntimeEnvironment["fhevm"].publicDecrypt(
          [encryptedCountAfterIncrement],
        );

        const encryptedBoolInput = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedBoolInput.addBool(true);
        const encryptedBoolValues = await encryptedBoolInput.encrypt();
        const encryptedBoolHandle = getRequiredArrayValue(
          encryptedBoolValues["handles"],
          0,
          "Expected first encrypted ebool handle",
        );
        const encryptedBoolHandleHex = hexlify(encryptedBoolHandle);

        const encryptedAddressInput = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedAddressInput.addAddress(alice.address);
        const encryptedAddressValues = await encryptedAddressInput.encrypt();
        const encryptedAddressHandle = getRequiredArrayValue(
          encryptedAddressValues["handles"],
          0,
          "Expected first encrypted eaddress handle",
        );
        const encryptedAddressHandleHex = hexlify(encryptedAddressHandle);
        const clearBoolAndAddressHexList = await coprocessor.queryHandlesBytes32AsHex([
          encryptedBoolHandleHex,
          encryptedAddressHandleHex,
        ]);
        const clearBoolHex = getRequiredArrayValue(
          clearBoolAndAddressHexList,
          0,
          "Expected clear text value for encrypted bool",
        );
        const clearAddressHex = getRequiredArrayValue(
          clearBoolAndAddressHexList,
          1,
          "Expected clear text value for encrypted address",
        );
        const clearBool = BigInt(clearBoolHex) === 1n;
        const clearAddress = getAddress(
          `0x${BigInt(clearAddressHex).toString(16).padStart(40, "0")}`,
        );
        const publicDecryptEboolResult = await hardhatRuntimeEnvironment[
          "fhevm"
        ].publicDecryptEbool(encryptedBoolHandleHex);
        const publicDecryptEaddressResult = await hardhatRuntimeEnvironment[
          "fhevm"
        ].publicDecryptEaddress(encryptedAddressHandleHex);
        const publicDecryptBoolAndAddressResult = await hardhatRuntimeEnvironment[
          "fhevm"
        ].publicDecrypt([encryptedBoolHandleHex, encryptedAddressHandleHex]);

        const relayerPublicDecryptResponse = await minimalProviderSend(
          provider,
          relayer.RELAYER_V1_PUBLIC_DECRYPT,
          [
            {
              ciphertextHandles: [encryptedCountAfterIncrement],
            },
          ],
        );
        assertIsRelayerPublicDecryptResponse(relayerPublicDecryptResponse);

        const decodedValues = AbiCoder.defaultAbiCoder().decode(
          ["bytes[]"],
          relayerPublicDecryptResponse["decrypted_value"],
        );
        const firstDecodedValue = decodedValues[0];
        if (Array.isArray(firstDecodedValue) === false) {
          throw new Error(
            "Expected relayer public decrypt response decrypted_value to encode bytes[]",
          );
        }

        assert.equal(clearCount, 123n);
        assert.equal(publicDecryptEuintResult, 123n);
        assert.deepEqual(publicDecryptResult, [123n]);
        assert.equal(clearBool, true);
        assert.equal(publicDecryptEboolResult, true);
        assert.equal(publicDecryptEaddressResult, alice.address);
        assert.equal(clearAddress, alice.address);
        assert.deepEqual(publicDecryptBoolAndAddressResult, [true, alice.address]);
        assert.deepEqual(Array.from(firstDecodedValue), ["0x7b"]);
        assert.deepEqual(relayerPublicDecryptResponse["signatures"], []);
      },
    );
  });
});
