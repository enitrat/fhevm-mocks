import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HardhatPluginError } from "@nomicfoundation/hardhat-errors";
import { HardhatFhevmError } from "../src/error.ts";

describe("HardhatFhevmError", () => {
  it("creates a hardhat plugin error with fhevm plugin id", () => {
    const error = new HardhatFhevmError("boom");

    assert.equal(error.message, "boom");
    assert.equal(error.pluginId, "@fhevm/hardhat-plugin-v3");
    assert.equal(HardhatPluginError.isHardhatPluginError(error), true);
  });

  it("preserves parent error as cause", () => {
    const parent = new Error("parent");
    const error = new HardhatFhevmError("boom", parent);

    assert.equal(error.cause, parent);
  });
});
