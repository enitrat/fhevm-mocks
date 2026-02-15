import assert from "node:assert/strict";
import { describe, it } from "node:test";

import setupTaskAction from "../../../../src/internal/tasks/actions/setup.ts";
import { createTaskRuntimeEnvironmentFixture } from "./fixtures.ts";

describe("setup task action", () => {
  it("is a no-op for v2 cli compatibility", async () => {
    const taskRuntimeEnvironmentFixture = createTaskRuntimeEnvironmentFixture();

    await assert.doesNotReject(
      setupTaskAction({}, taskRuntimeEnvironmentFixture["runtimeEnvironment"]),
    );

    assert.equal(taskRuntimeEnvironmentFixture.getConnectCalls(), 0);
    assert.equal(taskRuntimeEnvironmentFixture.getCloseCalls(), 0);
  });
});
