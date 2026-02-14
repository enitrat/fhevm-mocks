import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HardhatFhevmError } from "../../../../src/error.ts";
import { requireTaskOption } from "../../../../src/internal/tasks/actions/task-options.ts";

describe("requireTaskOption", () => {
  it("returns the option value when provided", () => {
    const value = requireTaskOption("euint8", "type");
    assert.equal(value, "euint8");
  });

  it("throws a HardhatFhevmError when the option is missing", () => {
    assert.throws(
      () => requireTaskOption(undefined, "type"),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "Missing required option '--type'.");
        }
        return true;
      },
    );
  });
});
