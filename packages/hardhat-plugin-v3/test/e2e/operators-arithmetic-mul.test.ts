import { describe, it } from "node:test";

import { expectArithmeticOperatorFlow } from "./operators-arithmetic-helpers.ts";

describe("e2e TestOperatorArithmetic", () => {
  it("executes one arithmetic mul operator flow with encrypted inputs", async () => {
    await expectArithmeticOperatorFlow({
      operatorMethodName: "mul_euint8_euint8",
      operatorLabel: "mul",
      firstValue: 13,
      secondValue: 7,
    });
  });
});
