import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ZeroHash } from "ethers";

import { HardhatFhevmError } from "../../src/error.ts";
import {
  withE2EFixtureNetworkConnection,
} from "./hre-bootstrap.ts";
import {
  getRequiredFirstSigner,
} from "./scenario-helpers.ts";

describe("e2e user decrypt validation", () => {
  it("rejects userDecrypt with empty contractAddresses", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ networkConnection }) => {
        const alice = await getRequiredFirstSigner(networkConnection);
        const keyPair = networkConnection["fhevm"].generateKeypair();

        await assert.rejects(
          networkConnection["fhevm"].userDecrypt({
            handles: [],
            privateKey: keyPair["privateKey"],
            publicKey: keyPair["publicKey"],
            signature: ZeroHash,
            contractAddresses: [],
            userAddress: alice.address,
            startTimestamp: Math.floor(Date.now() / 1000).toString(),
            durationDays: 1,
          }),
          (error: unknown): boolean => {
            assert.equal(error instanceof HardhatFhevmError, true);
            if (error instanceof HardhatFhevmError) {
              assert.equal(error.message, "contractAddresses is empty");
            }
            return true;
          },
        );
      },
    );
  });

  it("rejects userDecrypt with more than 10 contractAddresses", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ networkConnection }) => {
        const alice = await getRequiredFirstSigner(networkConnection);
        const keyPair = networkConnection["fhevm"].generateKeypair();
        const tooManyAddresses = Array.from(
          { length: 11 },
          (_, i) =>
            `0x${(i + 1).toString(16).padStart(40, "0")}`,
        );

        await assert.rejects(
          networkConnection["fhevm"].userDecrypt({
            handles: [],
            privateKey: keyPair["privateKey"],
            publicKey: keyPair["publicKey"],
            signature: ZeroHash,
            contractAddresses: tooManyAddresses,
            userAddress: alice.address,
            startTimestamp: Math.floor(Date.now() / 1000).toString(),
            durationDays: 1,
          }),
          (error: unknown): boolean => {
            assert.equal(error instanceof HardhatFhevmError, true);
            if (error instanceof HardhatFhevmError) {
              assert.equal(
                error.message,
                "contractAddresses max length of 10 exceeded",
              );
            }
            return true;
          },
        );
      },
    );
  });

  it("rejects userDecrypt with zero durationDays", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ networkConnection }) => {
        const alice = await getRequiredFirstSigner(networkConnection);
        const keyPair = networkConnection["fhevm"].generateKeypair();

        await assert.rejects(
          networkConnection["fhevm"].userDecrypt({
            handles: [],
            privateKey: keyPair["privateKey"],
            publicKey: keyPair["publicKey"],
            signature: ZeroHash,
            contractAddresses: [alice.address],
            userAddress: alice.address,
            startTimestamp: Math.floor(Date.now() / 1000).toString(),
            durationDays: 0,
          }),
          (error: unknown): boolean => {
            assert.equal(error instanceof HardhatFhevmError, true);
            if (error instanceof HardhatFhevmError) {
              assert.equal(error.message, "durationDays is null");
            }
            return true;
          },
        );
      },
    );
  });

  it("rejects userDecrypt with expired deadline", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ networkConnection }) => {
        const alice = await getRequiredFirstSigner(networkConnection);
        const keyPair = networkConnection["fhevm"].generateKeypair();

        await assert.rejects(
          networkConnection["fhevm"].userDecrypt({
            handles: [],
            privateKey: keyPair["privateKey"],
            publicKey: keyPair["publicKey"],
            signature: ZeroHash,
            contractAddresses: [alice.address],
            userAddress: alice.address,
            startTimestamp: "10",
            durationDays: 1,
          }),
          (error: unknown): boolean => {
            assert.equal(error instanceof HardhatFhevmError, true);
            if (error instanceof HardhatFhevmError) {
              assert.equal(
                error.message,
                "User decrypt request has expired",
              );
            }
            return true;
          },
        );
      },
    );
  });

  it("rejects userDecrypt with durationDays exceeding 365", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ networkConnection }) => {
        const alice = await getRequiredFirstSigner(networkConnection);
        const keyPair = networkConnection["fhevm"].generateKeypair();

        await assert.rejects(
          networkConnection["fhevm"].userDecrypt({
            handles: [],
            privateKey: keyPair["privateKey"],
            publicKey: keyPair["publicKey"],
            signature: ZeroHash,
            contractAddresses: [alice.address],
            userAddress: alice.address,
            startTimestamp: Math.floor(Date.now() / 1000).toString(),
            durationDays: 366,
          }),
          (error: unknown): boolean => {
            assert.equal(error instanceof HardhatFhevmError, true);
            if (error instanceof HardhatFhevmError) {
              assert.equal(
                error.message,
                "durationDays is above max duration of 365",
              );
            }
            return true;
          },
        );
      },
    );
  });

  it("rejects userDecrypt with future startTimestamp", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ networkConnection }) => {
        const alice = await getRequiredFirstSigner(networkConnection);
        const keyPair = networkConnection["fhevm"].generateKeypair();
        const futureTimestamp = Math.floor(Date.now() / 1000) + 3600;

        await assert.rejects(
          networkConnection["fhevm"].userDecrypt({
            handles: [],
            privateKey: keyPair["privateKey"],
            publicKey: keyPair["publicKey"],
            signature: ZeroHash,
            contractAddresses: [alice.address],
            userAddress: alice.address,
            startTimestamp: futureTimestamp.toString(),
            durationDays: 1,
          }),
          (error: unknown): boolean => {
            assert.equal(error instanceof HardhatFhevmError, true);
            if (error instanceof HardhatFhevmError) {
              assert.equal(
                error.message,
                "startTimestamp is set in the future",
              );
            }
            return true;
          },
        );
      },
    );
  });
});
