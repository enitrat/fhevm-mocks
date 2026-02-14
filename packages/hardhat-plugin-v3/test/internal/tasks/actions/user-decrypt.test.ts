import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";

import { HardhatFhevmError } from "../../../../src/error.ts";
import userDecryptTaskAction from "../../../../src/internal/tasks/actions/user-decrypt.ts";
import {
  captureConsoleLog,
  createTaskRuntimeEnvironment,
  getFirstConsoleArgument,
} from "./fixtures.ts";

const HANDLE = "0x1111111111111111111111111111111111111111111111111111111111111111";
const CONTRACT = "0x2222222222222222222222222222222222222222";
const USER = "0x3333333333333333333333333333333333333333";

describe("user-decrypt task action", () => {
  it("throws when a required option is missing", async () => {
    const runtimeEnvironment = createTaskRuntimeEnvironment();

    await assert.rejects(
      userDecryptTaskAction(
        {
          type: "euint8",
          handle: HANDLE,
          user: USER,
          contract: undefined,
        },
        runtimeEnvironment,
      ),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "Missing required option '--contract'.");
        }
        return true;
      },
    );
  });

  it("throws for unknown fhe types", async () => {
    const runtimeEnvironment = createTaskRuntimeEnvironment();

    await assert.rejects(
      userDecryptTaskAction(
        {
          type: "does-not-exist",
          handle: HANDLE,
          user: USER,
          contract: CONTRACT,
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

  it("dispatches euint decrypts to userDecryptEuint", async () => {
    let receivedType: FhevmType | undefined;
    let receivedHandle: string | undefined;
    let receivedContractAddress: string | undefined;
    let receivedUser: unknown;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async userDecryptEuint(
        fhevmType,
        handleBytes32,
        contractAddress,
        userIdentity,
      ) {
        receivedType = fhevmType;
        receivedHandle = handleBytes32;
        receivedContractAddress = contractAddress;
        receivedUser = userIdentity;
        return 99n;
      },
    });
    const { calls, restore } = captureConsoleLog();

    try {
      await userDecryptTaskAction(
        {
          type: "euint8",
          handle: HANDLE,
          user: USER,
          contract: CONTRACT,
        },
        runtimeEnvironment,
      );
    } finally {
      restore();
    }

    assert.equal(receivedType, FhevmType.euint8);
    assert.equal(receivedHandle, HANDLE);
    assert.equal(receivedContractAddress, CONTRACT);
    assert.equal(receivedUser, USER);
    assert.equal(calls.length, 1);
    assert.equal(getFirstConsoleArgument(calls), 99n);
  });

  it("dispatches ebool decrypts to userDecryptEbool", async () => {
    let receivedHandle: string | undefined;
    let receivedContractAddress: string | undefined;
    let receivedUser: unknown;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async userDecryptEbool(handleBytes32, contractAddress, userIdentity) {
        receivedHandle = handleBytes32;
        receivedContractAddress = contractAddress;
        receivedUser = userIdentity;
        return false;
      },
    });
    const { calls, restore } = captureConsoleLog();

    try {
      await userDecryptTaskAction(
        {
          type: "ebool",
          handle: HANDLE,
          user: USER,
          contract: CONTRACT,
        },
        runtimeEnvironment,
      );
    } finally {
      restore();
    }

    assert.equal(receivedHandle, HANDLE);
    assert.equal(receivedContractAddress, CONTRACT);
    assert.equal(receivedUser, USER);
    assert.equal(calls.length, 1);
    assert.equal(getFirstConsoleArgument(calls), false);
  });

  it("dispatches eaddress decrypts to userDecryptEaddress", async () => {
    const clearAddress = "0x00000000000000000000000000000000000000ff";
    let receivedHandle: string | undefined;
    let receivedContractAddress: string | undefined;
    let receivedUser: unknown;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async userDecryptEaddress(handleBytes32, contractAddress, userIdentity) {
        receivedHandle = handleBytes32;
        receivedContractAddress = contractAddress;
        receivedUser = userIdentity;
        return clearAddress;
      },
    });
    const { calls, restore } = captureConsoleLog();

    try {
      await userDecryptTaskAction(
        {
          type: "eaddress",
          handle: HANDLE,
          user: USER,
          contract: CONTRACT,
        },
        runtimeEnvironment,
      );
    } finally {
      restore();
    }

    assert.equal(receivedHandle, HANDLE);
    assert.equal(receivedContractAddress, CONTRACT);
    assert.equal(receivedUser, USER);
    assert.equal(calls.length, 1);
    assert.equal(getFirstConsoleArgument(calls), clearAddress);
  });
});
