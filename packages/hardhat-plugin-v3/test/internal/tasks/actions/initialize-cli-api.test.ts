import assert from "node:assert/strict";
import { describe, it } from "node:test";

import initializeCliApiTaskAction from "../../../../src/internal/tasks/actions/initialize-cli-api.ts";
import { createTaskRuntimeEnvironment } from "./fixtures.ts";

describe("initialize-cli-api task action", () => {
  it("initializes the fhevm CLI api", async () => {
    let initializeCalls = 0;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async initializeCLIApi() {
        initializeCalls += 1;
      },
    });

    await initializeCliApiTaskAction({}, runtimeEnvironment);

    assert.equal(initializeCalls, 1);
  });
});
