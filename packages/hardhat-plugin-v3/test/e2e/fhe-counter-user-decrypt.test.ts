import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  FhevmType,
  MockRelayerEncryptedInput,
} from "@fhevm/mock-utils";
import { ZeroHash, hexlify } from "ethers";

import {
  withE2EFixtureNetworkConnection,
} from "./hre-bootstrap.ts";
import {
  LOCAL_ACL_ADDRESS,
  setupMockInfrastructure,
} from "./mock-fhevm-infrastructure.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  deployInitializedE2EContract,
  getRequiredFirstSigner,
  getRequiredMethod,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

type FHECounterUserDecryptContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  increment(inputEuint32: string, inputProof: string): Promise<WaitableTransaction>;
  getCount(): Promise<string>;
};

describe("e2e FHECounterUserDecrypt", () => {
  it("verifies encrypted uint32 increments as 1 then 3 via coprocessor query and exercises user decrypt plugin paths", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        const { inputVerifier, coprocessor, relayerProvider } =
          await setupMockInfrastructure(networkConnection, "FHECounterUserDecrypt");
        const alice = await getRequiredFirstSigner(networkConnection);

        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          FHECounterUserDecryptContract
        >("FHECounterUserDecrypt", alice);
        const { contract, contractAddress } = await deployInitializedE2EContract(
          hardhatRuntimeEnvironment,
          contractFactory,
          "FHECounterUserDecrypt",
        );

        const encryptedInputBuilderOne = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInputBuilderOne.add32(1n);
        const encryptedInputOne = await encryptedInputBuilderOne.encrypt();
        const handleOne = getRequiredArrayValue(
          encryptedInputOne["handles"],
          0,
          "Expected first encrypted handle for first counter increment",
        );

        const encryptedInputBuilderTwo = new MockRelayerEncryptedInput(
          relayerProvider,
          31337,
          contractAddress,
          alice.address,
          LOCAL_ACL_ADDRESS,
          inputVerifier,
        );
        encryptedInputBuilderTwo.add32(2n);
        const encryptedInputTwo = await encryptedInputBuilderTwo.encrypt();
        const handleTwo = getRequiredArrayValue(
          encryptedInputTwo["handles"],
          0,
          "Expected first encrypted handle for second counter increment",
        );

        const encryptedCountBeforeIncrement = await contract.getCount();
        assert.equal(encryptedCountBeforeIncrement, ZeroHash);

        const increment = getRequiredMethod(contract, "increment");
        await waitForWaitableTransaction(
          increment(
            hexlify(handleOne),
            hexlify(encryptedInputOne["inputProof"]),
          ),
        );

        const encryptedCountAfterIncrementOne = await contract.getCount();

        await waitForWaitableTransaction(
          increment(
            hexlify(handleTwo),
            hexlify(encryptedInputTwo["inputProof"]),
          ),
        );

        const encryptedCountAfterIncrementTwo = await contract.getCount();
        const clearTextValuesAfterIncrementOne = await coprocessor.queryHandlesBytes32AsHex([
          encryptedCountAfterIncrementOne,
        ]);
        const clearTextValueAfterIncrementOneHex = getRequiredArrayValue(
          clearTextValuesAfterIncrementOne,
          0,
          "Expected clear text value after first increment",
        );
        const clearCountAfterIncrementOneFromCoprocessor = BigInt(
          clearTextValueAfterIncrementOneHex,
        );
        const clearTextValuesAfterIncrementTwo = await coprocessor.queryHandlesBytes32AsHex([
          encryptedCountAfterIncrementTwo,
        ]);
        const clearTextValueAfterIncrementTwoHex = getRequiredArrayValue(
          clearTextValuesAfterIncrementTwo,
          0,
          "Expected clear text value after second increment",
        );
        const clearCountAfterIncrementTwoFromCoprocessor = BigInt(
          clearTextValueAfterIncrementTwoHex,
        );

        const clearCountAfterIncrementOne = await hardhatRuntimeEnvironment[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint32,
          encryptedCountAfterIncrementOne,
          contractAddress,
          alice,
        );
        const clearCountAfterIncrementTwo = await hardhatRuntimeEnvironment[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint32,
          encryptedCountAfterIncrementTwo,
          contractAddress,
          alice,
        );

        const keyPair = hardhatRuntimeEnvironment["fhevm"].generateKeypair();
        const decryptedResults = await hardhatRuntimeEnvironment["fhevm"].userDecrypt(
          [
            {
              handle: encryptedCountAfterIncrementOne,
              contractAddress,
            },
            {
              handle: encryptedCountAfterIncrementTwo,
              contractAddress,
            },
          ],
          keyPair["privateKey"],
          keyPair["publicKey"],
          ZeroHash,
          [contractAddress],
          alice.address,
          Date.now().toString(),
          365,
        );

        assert.equal(clearCountAfterIncrementOneFromCoprocessor, 1n);
        assert.equal(clearCountAfterIncrementTwoFromCoprocessor, 3n);
        assert.equal(clearCountAfterIncrementOne, 1n);
        assert.equal(clearCountAfterIncrementTwo, 3n);
        assert.deepEqual(decryptedResults, {
          [encryptedCountAfterIncrementOne]: 1n,
          [encryptedCountAfterIncrementTwo]: 3n,
        });
      },
    );
  });
});
