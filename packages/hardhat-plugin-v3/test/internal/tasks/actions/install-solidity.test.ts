import assert from "node:assert/strict";
import { describe, it } from "node:test";

import installSolidityTaskAction from "../../../../src/internal/tasks/actions/install-solidity.ts";
import { createTaskRuntimeEnvironmentFixture } from "./fixtures.ts";

describe("install-solidity task action", () => {
  it("is a no-op when ignoreCache is false", async () => {
    const taskRuntimeEnvironmentFixture = createTaskRuntimeEnvironmentFixture();

    await assert.doesNotReject(
      installSolidityTaskAction(
        { ignoreCache: false },
        taskRuntimeEnvironmentFixture["runtimeEnvironment"],
      ),
    );

    assert.equal(taskRuntimeEnvironmentFixture.getConnectCalls(), 0);
    assert.equal(taskRuntimeEnvironmentFixture.getCloseCalls(), 0);
  });

  it("is a no-op when ignoreCache is true", async () => {
    const taskRuntimeEnvironmentFixture = createTaskRuntimeEnvironmentFixture();

    await assert.doesNotReject(
      installSolidityTaskAction(
        { ignoreCache: true },
        taskRuntimeEnvironmentFixture["runtimeEnvironment"],
      ),
    );

    assert.equal(taskRuntimeEnvironmentFixture.getConnectCalls(), 0);
    assert.equal(taskRuntimeEnvironmentFixture.getCloseCalls(), 0);
  });
});
