import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { CoprocessorConfig } from "@fhevm/mock-utils";
import { HardhatFhevmError } from "../../../../src/error.ts";
import checkFhevmCompatibilityTaskAction from "../../../../src/internal/tasks/actions/check-fhevm-compatibility.ts";
import {
  createTaskRuntimeEnvironment,
  getFirstConsoleArgument,
  runWithCapturedConsoleLog,
} from "./fixtures.ts";

describe("check-fhevm-compatibility task action", () => {
  it("throws when the address option is missing", async () => {
    const runtimeEnvironment = createTaskRuntimeEnvironment();

    await assert.rejects(
      checkFhevmCompatibilityTaskAction({ address: undefined }, runtimeEnvironment),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "Missing required option '--address'.");
        }
        return true;
      },
    );
  });

  it("logs the coprocessor configuration", async () => {
    const contractAddress = "0x1111111111111111111111111111111111111111";
    const coprocessorConfig = {
      ACLAddress: "0x0000000000000000000000000000000000000001",
      CoprocessorAddress: "0x0000000000000000000000000000000000000002",
      KMSVerifierAddress: "0x0000000000000000000000000000000000000003",
    } as const satisfies CoprocessorConfig;
    let receivedAddress: string | undefined;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async getCoprocessorConfig(requestedAddress) {
        receivedAddress = requestedAddress;
        return coprocessorConfig;
      },
    });
    const calls = await runWithCapturedConsoleLog(async () =>
      checkFhevmCompatibilityTaskAction(
        {
          address: contractAddress,
        },
        runtimeEnvironment,
      ),
    );

    assert.equal(receivedAddress, contractAddress);
    assert.equal(calls.length, 1);
    assert.equal(
      getFirstConsoleArgument(calls),
      JSON.stringify(coprocessorConfig, null, 2),
    );
  });
});
