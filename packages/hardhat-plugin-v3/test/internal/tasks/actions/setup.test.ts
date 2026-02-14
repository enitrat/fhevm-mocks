import assert from "node:assert/strict";
import { describe, it } from "node:test";

import setupTaskAction from "../../../../src/internal/tasks/actions/setup.ts";
import { createTaskRuntimeEnvironment } from "./fixtures.ts";

describe("setup task action", () => {
  it("initializes the fhevm CLI api", async () => {
    let initializeCalls = 0;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async initializeCLIApi() {
        initializeCalls += 1;
      },
    });

    await setupTaskAction({}, runtimeEnvironment);

    assert.equal(initializeCalls, 1);
  });
});
