import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";

import { HardhatFhevmError } from "../../../../src/error.ts";
import publicDecryptTaskAction from "../../../../src/internal/tasks/actions/public-decrypt.ts";
import {
  captureConsoleLog,
  createTaskRuntimeEnvironment,
  getFirstConsoleArgument,
} from "./fixtures.ts";

const HANDLE = "0x1111111111111111111111111111111111111111111111111111111111111111";

describe("public-decrypt task action", () => {
  it("throws when a required option is missing", async () => {
    const runtimeEnvironment = createTaskRuntimeEnvironment();

    await assert.rejects(
      publicDecryptTaskAction(
        {
          type: undefined,
          handle: HANDLE,
        },
        runtimeEnvironment,
      ),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "Missing required option '--type'.");
        }
        return true;
      },
    );
  });

  it("throws for unknown fhe types", async () => {
    const runtimeEnvironment = createTaskRuntimeEnvironment();

    await assert.rejects(
      publicDecryptTaskAction(
        {
          type: "does-not-exist",
          handle: HANDLE,
        },
        runtimeEnvironment,
      ),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "Unknown FHE type 'does-not-exist'.");
        }
        return true;
      },
    );
  });

  it("dispatches euint decrypts to publicDecryptEuint", async () => {
    let receivedType: FhevmType | undefined;
    let receivedHandle: string | undefined;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async publicDecryptEuint(fhevmType, handleBytes32) {
        receivedType = fhevmType;
        receivedHandle = handleBytes32;
        return 42n;
      },
    });
    const { calls, restore } = captureConsoleLog();

    try {
      await publicDecryptTaskAction(
        {
          type: "euint8",
          handle: HANDLE,
        },
        runtimeEnvironment,
      );
    } finally {
      restore();
    }

    assert.equal(receivedType, FhevmType.euint8);
    assert.equal(receivedHandle, HANDLE);
    assert.equal(calls.length, 1);
    assert.equal(getFirstConsoleArgument(calls), 42n);
  });

  it("dispatches ebool decrypts to publicDecryptEbool", async () => {
    let receivedHandle: string | undefined;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async publicDecryptEbool(handleBytes32) {
        receivedHandle = handleBytes32;
        return true;
      },
    });
    const { calls, restore } = captureConsoleLog();

    try {
      await publicDecryptTaskAction(
        {
          type: "ebool",
          handle: HANDLE,
        },
        runtimeEnvironment,
      );
    } finally {
      restore();
    }

    assert.equal(receivedHandle, HANDLE);
    assert.equal(calls.length, 1);
    assert.equal(getFirstConsoleArgument(calls), true);
  });

  it("dispatches eaddress decrypts to publicDecryptEaddress", async () => {
    const clearAddress = "0x00000000000000000000000000000000000000ff";
    let receivedHandle: string | undefined;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async publicDecryptEaddress(handleBytes32) {
        receivedHandle = handleBytes32;
        return clearAddress;
      },
    });
    const { calls, restore } = captureConsoleLog();

    try {
      await publicDecryptTaskAction(
        {
          type: "eaddress",
          handle: HANDLE,
        },
        runtimeEnvironment,
      );
    } finally {
      restore();
    }

    assert.equal(receivedHandle, HANDLE);
    assert.equal(calls.length, 1);
    assert.equal(getFirstConsoleArgument(calls), clearAddress);
  });
});
