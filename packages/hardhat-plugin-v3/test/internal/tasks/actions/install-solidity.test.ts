import assert from "node:assert/strict";
import { describe, it } from "node:test";

import installSolidityTaskAction from "../../../../src/internal/tasks/actions/install-solidity.ts";
import { createTaskRuntimeEnvironment } from "./fixtures.ts";

describe("install-solidity task action", () => {
  it("initializes the fhevm CLI api", async () => {
    let initializeCalls = 0;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async initializeCLIApi() {
        initializeCalls += 1;
      },
    });

    await installSolidityTaskAction({ ignoreCache: false }, runtimeEnvironment);

    assert.equal(initializeCalls, 1);
  });

  it("accepts ignoreCache for v2 cli compatibility", async () => {
    let initializeCalls = 0;
    const runtimeEnvironment = createTaskRuntimeEnvironment({
      async initializeCLIApi() {
        initializeCalls += 1;
      },
    });

    await installSolidityTaskAction({ ignoreCache: true }, runtimeEnvironment);

    assert.equal(initializeCalls, 1);
  });
});
