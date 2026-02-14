import { describe, it } from "node:test";

import { expectArithmeticOperatorFlow } from "./operators-arithmetic-helpers.ts";

describe("e2e TestOperatorArithmetic", () => {
  it("executes one arithmetic div operator flow with encrypted inputs", async () => {
    await expectArithmeticOperatorFlow({
      operatorMethodName: "div_euint8_euint8",
      operatorLabel: "div",
      firstValue: 27,
      secondValue: 31,
    });
  });
});
