import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MockRelayerEncryptedInput } from "@fhevm/mock-utils";
import { ZeroHash, hexlify } from "ethers";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  LOCAL_ACL_ADDRESS,
  setupMockInfrastructure,
} from "./mock-fhevm-infrastructure.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  deployInitializedE2EContract,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

type FHECounterPublicDecryptContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  increment(inputEuint32: string, inputProof: string): Promise<WaitableTransaction>;
  getCount(): Promise<string>;
};

function getRequiredCounterMethod<
  MethodName extends keyof FHECounterPublicDecryptContract,
>(
  contract: FHECounterPublicDecryptContract,
  methodName: MethodName,
): FHECounterPublicDecryptContract[MethodName] {
  const method = contract[methodName];
  if (typeof method !== "function") {
    throw new Error(`Expected method ${methodName}`);
  }

  return method;
}

describe("e2e FHECounterPublicDecrypt", () => {
  it("decrypts uint32 increment result as 123", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const { alice, inputVerifier, coprocessor, relayerProvider } =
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

        const increment = getRequiredCounterMethod(contract, "increment");
        await waitForWaitableTransaction(
          increment(hexlify(encryptedHandle), hexlify(encryptedValues["inputProof"])),
        );

        const getCount = getRequiredCounterMethod(contract, "getCount");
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

        assert.equal(clearCount, 123n);
      },
    );
  });
});
