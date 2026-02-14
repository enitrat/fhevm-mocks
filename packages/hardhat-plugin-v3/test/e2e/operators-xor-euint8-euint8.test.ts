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
  getRequiredMethod,
  queryRequiredClearTextBigInt,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

type TestOperatorXorContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  xor_euint8_euint8(
    inputA: string,
    inputB: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
  resEuint8(): Promise<string>;
};

describe("e2e operators xor_euint8_euint8", () => {
  it("decrypts concrete clear result for encrypted euint8 ^ euint8", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const { alice, inputVerifier, coprocessor, relayerProvider } =
          await setupMockInfrastructure(networkConnection, "operator");

        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          TestOperatorXorContract
        >("TestOperatorXor", alice);
        const { contract, contractAddress } = await deployInitializedE2EContract(
          hardhatRuntimeEnvironment,
          contractFactory,
          "TestOperatorXor",
        );

        const encryptedInputBuilder = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInputBuilder.add8(239n);
        encryptedInputBuilder.add8(14n);
        const encryptedInputs = await encryptedInputBuilder.encrypt();

        const firstHandle = getRequiredArrayValue(
          encryptedInputs["handles"],
          0,
          "Expected first encrypted handle for xor_euint8_euint8",
        );
        const secondHandle = getRequiredArrayValue(
          encryptedInputs["handles"],
          1,
          "Expected second encrypted handle for xor_euint8_euint8",
        );

        const xorEuint8Euint8 = getRequiredMethod(
          contract,
          "xor_euint8_euint8",
        );
        await waitForWaitableTransaction(
          xorEuint8Euint8(
            hexlify(firstHandle),
            hexlify(secondHandle),
            hexlify(encryptedInputs["inputProof"]),
          ),
        );

        const resEuint8 = getRequiredMethod(contract, "resEuint8");
        const encryptedResult = await resEuint8();
        const pluginDecryptedResult = await hardhatRuntimeEnvironment[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint8,
          encryptedResult,
          contractAddress,
          alice,
        );
        const clearResult = await queryRequiredClearTextBigInt(
          coprocessor,
          encryptedResult,
          "Expected decrypted clear text value",
        );

        assert.equal(clearResult, 225n);
        assert.equal(pluginDecryptedResult, 225n);
      },
    );
  });
});
