import assert from "node:assert/strict";
import { describe, it } from "node:test";

import initializeCliApiTaskAction from "../../../../src/internal/tasks/actions/initialize-cli-api.ts";
import { createTaskRuntimeEnvironmentFixture } from "./fixtures.ts";

describe("initialize-cli-api task action", () => {
  it("initializes the fhevm CLI api via a network connection and closes it", async () => {
    let initializeCalls = 0;
    const taskRuntimeEnvironmentFixture = createTaskRuntimeEnvironmentFixture({
      async initializeCLIApi() {
        initializeCalls += 1;
      },
    });

    await initializeCliApiTaskAction(
      {},
      taskRuntimeEnvironmentFixture["runtimeEnvironment"],
    );

    assert.equal(initializeCalls, 1);
    assert.equal(taskRuntimeEnvironmentFixture.getConnectCalls(), 1);
    assert.equal(taskRuntimeEnvironmentFixture.getCloseCalls(), 1);
  });
});
