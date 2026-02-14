import { describe, it } from "node:test";

import { expectArithmeticOperatorFlow } from "./operators-arithmetic-helpers.ts";

describe("e2e TestOperatorArithmetic", () => {
  it("executes one arithmetic add operator flow with encrypted inputs", async () => {
    await expectArithmeticOperatorFlow({
      operatorMethodName: "add_euint8_euint8",
      operatorLabel: "add",
      firstValue: 80,
      secondValue: 76,
    });
  });
});
