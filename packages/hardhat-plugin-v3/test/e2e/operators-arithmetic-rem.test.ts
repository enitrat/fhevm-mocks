import { describe, it } from "node:test";

import { expectArithmeticOperatorFlow } from "./operators-arithmetic-helpers.ts";

describe("e2e TestOperatorArithmetic", () => {
  it("executes one arithmetic rem operator flow with encrypted inputs", async () => {
    await expectArithmeticOperatorFlow({
      operatorMethodName: "rem_euint8_euint8",
      operatorLabel: "rem",
      firstValue: 44,
      secondValue: 149,
    });
  });
});
