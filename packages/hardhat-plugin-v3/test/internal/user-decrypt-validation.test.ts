import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HardhatFhevmError } from "../../src/error.ts";
import {
  validateUserDecryptContractAddresses,
  validateUserDecryptDeadline,
  validateUserDecryptPublicKey,
} from "../../src/internal/user-decrypt-validation.ts";

describe("validateUserDecryptContractAddresses", () => {
  it("accepts a single contract address", () => {
    assert.doesNotThrow(() => {
      validateUserDecryptContractAddresses(["0x1111"]);
    });
  });

  it("accepts exactly 10 contract addresses", () => {
    const addresses = Array.from({ length: 10 }, (_, i) => `0x${i}`);

    assert.doesNotThrow(() => {
      validateUserDecryptContractAddresses(addresses);
    });
  });

  it("throws when contractAddresses is empty", () => {
    assert.throws(
      () => validateUserDecryptContractAddresses([]),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "contractAddresses is empty");
        }
        return true;
      },
    );
  });

  it("throws when contractAddresses exceeds max length of 10", () => {
    const addresses = Array.from({ length: 11 }, (_, i) => `0x${i}`);

    assert.throws(
      () => validateUserDecryptContractAddresses(addresses),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(
            error.message,
            "contractAddresses max length of 10 exceeded",
          );
        }
        return true;
      },
    );
  });
});

describe("validateUserDecryptDeadline", () => {
  function currentTimestamp(): number {
    return Math.floor(Date.now() / 1000);
  }

  it("accepts a valid deadline with current start and 1 day duration", () => {
    assert.doesNotThrow(() => {
      validateUserDecryptDeadline(String(currentTimestamp()), "1");
    });
  });

  it("accepts a valid deadline with 365 day duration", () => {
    assert.doesNotThrow(() => {
      validateUserDecryptDeadline(String(currentTimestamp()), "365");
    });
  });

  it("accepts numeric startTimestamp and durationDays", () => {
    assert.doesNotThrow(() => {
      validateUserDecryptDeadline(currentTimestamp(), 1);
    });
  });

  it("throws when durationDays is zero", () => {
    assert.throws(
      () => validateUserDecryptDeadline(String(currentTimestamp()), "0"),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "durationDays is null");
        }
        return true;
      },
    );
  });

  it("throws when durationDays exceeds 365", () => {
    assert.throws(
      () => validateUserDecryptDeadline(String(currentTimestamp()), "366"),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(
            error.message,
            "durationDays is above max duration of 365",
          );
        }
        return true;
      },
    );
  });

  it("throws when startTimestamp is in the future", () => {
    const futureTimestamp = currentTimestamp() + 3600;

    assert.throws(
      () => validateUserDecryptDeadline(String(futureTimestamp), "1"),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "startTimestamp is set in the future");
        }
        return true;
      },
    );
  });

  it("throws when user decrypt request has expired", () => {
    // 10 seconds since epoch + 1 day = 86410, far less than current time
    assert.throws(
      () => validateUserDecryptDeadline("10", "1"),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "User decrypt request has expired");
        }
        return true;
      },
    );
  });
});

describe("validateUserDecryptPublicKey", () => {
  it("accepts a non-empty publicKey", () => {
    assert.doesNotThrow(() => {
      validateUserDecryptPublicKey("0x1234");
    });
  });

  it("throws when publicKey is empty", () => {
    assert.throws(
      () => validateUserDecryptPublicKey(""),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(
            error.message,
            "Invalid user decrypt publicKey: publicKey is empty",
          );
        }
        return true;
      },
    );
  });
});
