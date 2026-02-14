import { describe, it } from "node:test";

import { expectArithmeticOperatorFlow } from "./operators-arithmetic-helpers.ts";

describe("e2e TestOperatorArithmetic", () => {
  it("executes one arithmetic sub operator flow with encrypted inputs", async () => {
    await expectArithmeticOperatorFlow({
      operatorMethodName: "sub_euint8_euint8",
      operatorLabel: "sub",
      firstValue: 34,
      secondValue: 30,
    });
  });
});
