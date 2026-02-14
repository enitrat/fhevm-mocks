import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  SCOPE_FHEVM,
  SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY,
  SCOPE_FHEVM_TASK_INSTALL_SOLIDITY,
  SCOPE_FHEVM_TASK_PUBLIC_DECRYPT,
  SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG,
  SCOPE_FHEVM_TASK_SETUP,
  SCOPE_FHEVM_TASK_USER_DECRYPT,
} from "../src/task-names.ts";

describe("task names", () => {
  it("exports the fhevm scope name", () => {
    assert.equal(SCOPE_FHEVM, "fhevm");
  });

  it("exports setup task name", () => {
    assert.equal(SCOPE_FHEVM_TASK_SETUP, "setup");
  });

  it("exports install solidity task name", () => {
    assert.equal(SCOPE_FHEVM_TASK_INSTALL_SOLIDITY, "install-solidity");
  });

  it("exports user decrypt task name", () => {
    assert.equal(SCOPE_FHEVM_TASK_USER_DECRYPT, "user-decrypt");
  });

  it("exports public decrypt task name", () => {
    assert.equal(SCOPE_FHEVM_TASK_PUBLIC_DECRYPT, "public-decrypt");
  });

  it("exports fhevm compatibility task name", () => {
    assert.equal(
      SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY,
      "check-fhevm-compatibility",
    );
  });

  it("exports resolve fhevm config task name", () => {
    assert.equal(SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG, "resolve-fhevm-config");
  });
});
