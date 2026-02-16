import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  FhevmType,
} from "@fhevm/mock-utils";
import { ZeroHash, hexlify } from "ethers";

import {
  withE2EFixtureNetworkConnection,
} from "./hre-bootstrap.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  deployInitializedE2EContract,
  getRequiredActiveMockCoprocessor,
  getRequiredFirstSigner,
  getRequiredMethod,
  queryRequiredClearTextBigInt,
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
      async ({ networkConnection }) => {
        const alice = await getRequiredFirstSigner(networkConnection);
        const coprocessor = getRequiredActiveMockCoprocessor();

        const contractFactory = await networkConnection["ethers"].getContractFactory<
          [],
          FHECounterUserDecryptContract
        >("FHECounterUserDecrypt", alice);
        const { contract, contractAddress } = await deployInitializedE2EContract(
          networkConnection,
          contractFactory,
          "FHECounterUserDecrypt",
        );

        const encryptedInputBuilderOne = networkConnection[
          "fhevm"
        ].createEncryptedInput(
          contractAddress,
          alice.address,
        );
        encryptedInputBuilderOne.add32(1n);
        const encryptedInputOne = await encryptedInputBuilderOne.encrypt();
        const handleOne = getRequiredArrayValue(
          encryptedInputOne["handles"],
          0,
          "Expected first encrypted handle for first counter increment",
        );

        const encryptedInputBuilderTwo = networkConnection[
          "fhevm"
        ].createEncryptedInput(
          contractAddress,
          alice.address,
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
        const clearCountAfterIncrementOneFromCoprocessor =
          await queryRequiredClearTextBigInt(
            coprocessor,
            encryptedCountAfterIncrementOne,
            "Expected clear text value after first increment",
          );
        const clearCountAfterIncrementTwoFromCoprocessor =
          await queryRequiredClearTextBigInt(
            coprocessor,
            encryptedCountAfterIncrementTwo,
            "Expected clear text value after second increment",
          );

        const clearCountAfterIncrementOne = await networkConnection[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint32,
          encryptedCountAfterIncrementOne,
          contractAddress,
          alice,
        );
        const clearCountAfterIncrementTwo = await networkConnection[
          "fhevm"
        ].userDecryptEuint(
          FhevmType.euint32,
          encryptedCountAfterIncrementTwo,
          contractAddress,
          alice,
        );

        const keyPair = networkConnection["fhevm"].generateKeypair();
        const decryptedResults = await networkConnection["fhevm"].userDecrypt({
          handles: [
            {
              handle: encryptedCountAfterIncrementOne,
              contractAddress,
            },
            {
              handle: encryptedCountAfterIncrementTwo,
              contractAddress,
            },
          ],
          privateKey: keyPair["privateKey"],
          publicKey: keyPair["publicKey"],
          signature: ZeroHash,
          contractAddresses: [contractAddress],
          userAddress: alice.address,
          startTimestamp: Math.floor(Date.now() / 1000).toString(),
          durationDays: 365,
        });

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
