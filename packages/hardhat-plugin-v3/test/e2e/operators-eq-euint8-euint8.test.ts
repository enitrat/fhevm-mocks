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
  getRequiredMethod,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

type TestOperatorEqContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  eq_euint8_euint8(
    inputA: string,
    inputB: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
  resEbool(): Promise<string>;
};

describe("e2e operators eq_euint8_euint8", () => {
  it("decrypts true clear result for encrypted euint8 == euint8", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const { alice, inputVerifier, coprocessor, relayerProvider } =
          await setupMockInfrastructure(networkConnection, "operator");

        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          TestOperatorEqContract
        >("TestOperatorEq", alice);
        const { contract, contractAddress } = await deployInitializedE2EContract(
          hardhatRuntimeEnvironment,
          contractFactory,
          "TestOperatorEq",
        );

        const encryptedInputBuilder = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInputBuilder.add8(221n);
        encryptedInputBuilder.add8(221n);
        const encryptedInputs = await encryptedInputBuilder.encrypt();

        const firstHandle = getRequiredArrayValue(
          encryptedInputs["handles"],
          0,
          "Expected first encrypted handle for eq_euint8_euint8",
        );
        const secondHandle = getRequiredArrayValue(
          encryptedInputs["handles"],
          1,
          "Expected second encrypted handle for eq_euint8_euint8",
        );

        const eqEuint8Euint8 = getRequiredMethod(
          contract,
          "eq_euint8_euint8",
        );
        await waitForWaitableTransaction(
          eqEuint8Euint8(
            hexlify(firstHandle),
            hexlify(secondHandle),
            hexlify(encryptedInputs["inputProof"]),
          ),
        );

        const resEbool = getRequiredMethod(contract, "resEbool");
        const encryptedResult = await resEbool();
        const pluginDecryptedResult = await hardhatRuntimeEnvironment[
          "fhevm"
        ].userDecryptEbool(encryptedResult, contractAddress, alice);
        const clearTextValues = await coprocessor.queryHandlesBytes32AsHex([
          encryptedResult,
        ]);
        const clearResultHex = getRequiredArrayValue(
          clearTextValues,
          0,
          "Expected decrypted clear text value",
        );
        const clearResult = BigInt(clearResultHex) === 1n;

        assert.equal(clearResult, true);
        assert.equal(pluginDecryptedResult, true);
      },
    );
  });
});
