import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MockRelayerEncryptedInput } from "@fhevm/mock-utils";
import { hexlify } from "ethers";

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

type APlusBContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  setA(inputA: string, inputProof: string): Promise<WaitableTransaction>;
  setB(inputB: string, inputProof: string): Promise<WaitableTransaction>;
  computeAPlusB(): Promise<WaitableTransaction>;
  aplusb(): Promise<string>;
};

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

describe("e2e AplusB", () => {
  it("decrypts uint8 add result as 80 + 123 = 203", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const { alice, inputVerifier, coprocessor, relayerProvider } =
          await setupMockInfrastructure(networkConnection, "APlusB");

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
