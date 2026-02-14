import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HardhatFhevmError } from "../../src/error.ts";
import { assertHHFhevm } from "../../src/internal/error.ts";

describe("assertHHFhevm", () => {
  it("does not throw when condition is true", () => {
    assert.doesNotThrow(() => {
      assertHHFhevm(true, "should not throw");
    });
  });

  it("throws HardhatFhevmError with custom message when condition is false", () => {
    assert.throws(
      () => {
        assertHHFhevm(false, "custom assertion message");
      },
      (error: unknown) => {
        assert.equal(error instanceof HardhatFhevmError, true);

        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "custom assertion message");
          return true;
        }

        return false;
      },
    );
  });

  it("throws HardhatFhevmError with default message when condition is false and no message is provided", () => {
    assert.throws(
      () => {
        assertHHFhevm(false);
      },
      (error: unknown) => {
        assert.equal(error instanceof HardhatFhevmError, true);

        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "Fhevm assertion failed.");
          return true;
        }

        return false;
      },
    );
  });
});
