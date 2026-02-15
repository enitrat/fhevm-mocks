import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HardhatFhevmError } from "../../src/error.ts";
import {
  isRecord,
  parseNonNegativeSafeInteger,
  parseNonNegativeSafeIntegerOrUndefined,
} from "../../src/internal/type-guards.ts";

describe("internal type guards", () => {
  it("detects non-array object records", () => {
    assert.equal(isRecord({ key: "value" }), true);
    assert.equal(isRecord(Object.create(null)), true);
    assert.equal(isRecord([]), false);
    assert.equal(isRecord(null), false);
    assert.equal(isRecord("value"), false);
  });

  it("parses non-negative safe integers or returns undefined", () => {
    assert.equal(parseNonNegativeSafeIntegerOrUndefined(12), 12);
    assert.equal(parseNonNegativeSafeIntegerOrUndefined(12n), 12);
    assert.equal(parseNonNegativeSafeIntegerOrUndefined("12"), 12);
    assert.equal(parseNonNegativeSafeIntegerOrUndefined("0x0c"), 12);
    assert.equal(parseNonNegativeSafeIntegerOrUndefined(-1), undefined);
    assert.equal(parseNonNegativeSafeIntegerOrUndefined(-1n), undefined);
    assert.equal(
      parseNonNegativeSafeIntegerOrUndefined(
        `${BigInt(Number.MAX_SAFE_INTEGER) + 1n}`,
      ),
      undefined,
    );
    assert.equal(parseNonNegativeSafeIntegerOrUndefined("not-a-number"), undefined);
  });

  it("parses non-negative safe integers or throws a hardhat fhevm error", () => {
    assert.equal(parseNonNegativeSafeInteger("31337", "chainId"), 31337);

    assert.throws(
      () => parseNonNegativeSafeInteger("nope", "chainId"),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof Error === false) {
          throw new Error("Expected Error instance");
        }
        assert.equal(
          error.message,
          "Expected chainId to be a non-negative safe integer, received 'nope'",
        );
        return true;
      },
    );
  });
});
