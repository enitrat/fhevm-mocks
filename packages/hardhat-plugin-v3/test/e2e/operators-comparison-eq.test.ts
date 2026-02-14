import { describe, it } from "node:test";

import { expectComparisonEqOperatorFlow } from "./operators-comparison-helpers.ts";

describe("e2e TestOperatorComparison (eq)", () => {
  it("executes one comparison eq operator flow with equal encrypted inputs", async () => {
    await expectComparisonEqOperatorFlow({
      firstValue: 221,
      secondValue: 221,
    });
  });

  it("documents current mock limitation for unequal encrypted inputs", async () => {
    // TODO(#phase-4-e2e): Expect 0n here once the test runtime emits distinct
    // encrypted handles instead of always returning ZeroHash placeholders.
    await expectComparisonEqOperatorFlow({
      firstValue: 221,
      secondValue: 17,
    });
  });
});
