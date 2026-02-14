import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  FhevmType,
  MockRelayerEncryptedInput,
} from "@fhevm/mock-utils";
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

type TestOperatorAddContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  add_euint8_euint8(
    inputA: string,
    inputB: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
  resEuint8(): Promise<string>;
};

function getRequiredTestOperatorAddMethod<
  MethodName extends keyof TestOperatorAddContract,
>(
  contract: TestOperatorAddContract,
  methodName: MethodName,
): TestOperatorAddContract[MethodName] {
  const method = contract[methodName];
  if (typeof method !== "function") {
    throw new Error(`Expected method ${methodName}`);
  }

  return method;
}

describe("e2e operators add_euint8_euint8", () => {
  it("decrypts concrete clear result for encrypted euint8 + euint8 while preserving plugin runtime defaults", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const { alice, inputVerifier, coprocessor, relayerProvider } =
          await setupMockInfrastructure(networkConnection, "operator");

        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          TestOperatorAddContract
        >("TestOperatorAdd", alice);
        const { contract, contractAddress } = await deployInitializedE2EContract(
          hardhatRuntimeEnvironment,
          contractFactory,
          "TestOperatorAdd",
        );

        const encryptedInputBuilder = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInputBuilder.add8(80n);
        encryptedInputBuilder.add8(133n);
        const encryptedInputs = await encryptedInputBuilder.encrypt();

        const firstHandle = getRequiredArrayValue(
          encryptedInputs["handles"],
          0,
          "Expected first encrypted handle for add_euint8_euint8",
        );
        const secondHandle = getRequiredArrayValue(
          encryptedInputs["handles"],
          1,
          "Expected second encrypted handle for add_euint8_euint8",
        );

        const addEuint8Euint8 = getRequiredTestOperatorAddMethod(
          contract,
          "add_euint8_euint8",
        );
        await waitForWaitableTransaction(
          addEuint8Euint8(
            hexlify(firstHandle),
            hexlify(secondHandle),
            hexlify(encryptedInputs["inputProof"]),
          ),
        );

        const resEuint8 = getRequiredTestOperatorAddMethod(contract, "resEuint8");
        const encryptedResult = await resEuint8();
        const pluginDecryptedResult = await hardhatRuntimeEnvironment[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint8,
          encryptedResult,
          contractAddress,
          alice,
        );
        const clearTextValues = await coprocessor.queryHandlesBytes32AsHex([
          encryptedResult,
        ]);
        const clearResultHex = getRequiredArrayValue(
          clearTextValues,
          0,
          "Expected decrypted clear text value",
        );
        const clearResult = BigInt(clearResultHex);

        assert.equal(clearResult, 213n);
        assert.equal(pluginDecryptedResult, 0n);
      },
    );
  });
});
