import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HardhatFhevmError } from "../../../../src/error.ts";
import resolveFhevmConfigTaskAction from "../../../../src/internal/tasks/actions/resolve-fhevm-config.ts";
import {
  captureConsoleLog,
  createTaskRuntimeEnvironment,
  getFirstConsoleArgument,
} from "./fixtures.ts";

describe("resolve-fhevm-config task action", () => {
  it("throws when a required option is missing", async () => {
    const runtimeEnvironment = createTaskRuntimeEnvironment();

    await assert.rejects(
      resolveFhevmConfigTaskAction(
        {
          acl: "0x0000000000000000000000000000000000000001",
          kms: undefined,
        },
        runtimeEnvironment,
      ),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "Missing required option '--kms'.");
        }
        return true;
      },
    );
  });

  it("logs acl, kms, and relayer metadata", async () => {
    const acl = "0x00000000000000000000000000000000000000aa";
    const kms = "0x00000000000000000000000000000000000000bb";
    const relayerMetadata = {
      version: "0.1.0",
      chainId: 31337,
      gatewayChainId: 31337,
      ACLAddress: acl,
      CoprocessorAddress: "0x0000000000000000000000000000000000000002",
      KMSVerifierAddress: kms,
      InputVerifierAddress: "0x0000000000000000000000000000000000000003",
      relayerSignerAddress: "0x0000000000000000000000000000000000000004",
    };
    let getRelayerMetadataCalls = 0;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async getRelayerMetadata() {
        getRelayerMetadataCalls += 1;
        return relayerMetadata;
      },
    });
    const { calls, restore } = captureConsoleLog();

    try {
      await resolveFhevmConfigTaskAction(
        {
          acl,
          kms,
        },
        runtimeEnvironment,
      );
    } finally {
      restore();
    }

    assert.equal(getRelayerMetadataCalls, 1);
    assert.equal(calls.length, 1);
    assert.equal(
      getFirstConsoleArgument(calls),
      JSON.stringify(
        {
          acl,
          kms,
          relayerMetadata,
        },
        null,
        2,
      ),
    );
  });
});
