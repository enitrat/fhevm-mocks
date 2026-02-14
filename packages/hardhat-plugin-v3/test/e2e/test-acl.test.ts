import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType, MockRelayerEncryptedInput } from "@fhevm/mock-utils";
import { ZeroHash, hexlify } from "ethers";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  LOCAL_ACL_ADDRESS,
  setupMockInfrastructure,
} from "./mock-fhevm-infrastructure.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  deployInitializedE2EContract,
  getRequiredFirstSigner,
  getRequiredMethod,
  getRequiredSignerAtIndex,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

type TestACLContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  getCount(): Promise<string>;
  increment1(inputEuint32: string, inputProof: string): Promise<WaitableTransaction>;
  increment2(
    userAddress: string,
    inputEuint32: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
};

describe("e2e TestACL", () => {
  it("enforces signer ownership for encrypted input with FHE ACL semantics and delegated increment", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const { inputVerifier, coprocessor, relayerProvider } =
          await setupMockInfrastructure(networkConnection, "TestACL");
        const alice = await getRequiredFirstSigner(networkConnection);
        const bob = await getRequiredSignerAtIndex(networkConnection, 1);

        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          TestACLContract
        >("TestACL", alice);
        const { contract, contractAddress } = await deployInitializedE2EContract(
          hardhatRuntimeEnvironment,
          contractFactory,
          "TestACL",
        );

        const getCount = getRequiredMethod(contract, "getCount");
        const encryptedCountBeforeIncrement = await getCount();
        assert.equal(encryptedCountBeforeIncrement, ZeroHash);

        const encryptedInput = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInput.add32(1n);
        const encryptedValues = await encryptedInput.encrypt();
        const encryptedHandle = getRequiredArrayValue(
          encryptedValues["handles"],
          0,
          "Expected first encrypted handle for counter increment",
        );
        const encryptedInputProof = hexlify(encryptedValues["inputProof"]);

        const increment1 = getRequiredMethod(contract, "increment1");
        await waitForWaitableTransaction(
          increment1(hexlify(encryptedHandle), encryptedInputProof),
        );

        const encryptedCountAfterAliceIncrement = await getCount();
        const clearTextValuesAfterAliceIncrement = await coprocessor.queryHandlesBytes32AsHex([
          encryptedCountAfterAliceIncrement,
        ]);
        const clearTextValueAfterAliceIncrementHex = getRequiredArrayValue(
          clearTextValuesAfterAliceIncrement,
          0,
          "Expected clear text value after Alice increment",
        );
        const clearCountAfterAliceIncrementFromCoprocessor = BigInt(
          clearTextValueAfterAliceIncrementHex,
        );
        const clearCountAfterAliceIncrementFromPlugin = await hardhatRuntimeEnvironment[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint32,
          encryptedCountAfterAliceIncrement,
          contractAddress,
          alice,
        );

        const bobContract = contractFactory.connect(bob).attach(contractAddress);
        const bobIncrement1 = getRequiredMethod(bobContract, "increment1");
        await assert.rejects(
          async () => {
            await waitForWaitableTransaction(
              bobIncrement1(
                hexlify(encryptedHandle),
                encryptedInputProof,
              ),
            );
          },
          /unrecognized custom error/,
        );

        const bobIncrement2 = getRequiredMethod(bobContract, "increment2");
        await waitForWaitableTransaction(
          bobIncrement2(
            alice.address,
            hexlify(encryptedHandle),
            encryptedInputProof,
          ),
        );

        const encryptedCountAfterBobIncrement = await getCount();
        const clearTextValuesAfterBobIncrement = await coprocessor.queryHandlesBytes32AsHex([
          encryptedCountAfterBobIncrement,
        ]);
        const clearTextValueAfterBobIncrementHex = getRequiredArrayValue(
          clearTextValuesAfterBobIncrement,
          0,
          "Expected clear text value after Bob delegated increment",
        );
        const clearCountAfterBobIncrementFromCoprocessor = BigInt(
          clearTextValueAfterBobIncrementHex,
        );
        const clearCountAlice = await hardhatRuntimeEnvironment[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint32,
          encryptedCountAfterBobIncrement,
          contractAddress,
          alice,
        );
        const clearCountBob = await hardhatRuntimeEnvironment[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint32,
          encryptedCountAfterBobIncrement,
          contractAddress,
          bob,
        );

        assert.equal(clearCountAfterAliceIncrementFromCoprocessor, 1n);
        assert.equal(clearCountAfterBobIncrementFromCoprocessor, 2n);
        assert.equal(clearCountAfterAliceIncrementFromPlugin, 1n);
        assert.equal(clearCountAlice, 2n);
        assert.equal(clearCountBob, 2n);
      },
    );
  });
});
