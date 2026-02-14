import { describe, it } from "node:test";

import { expectComparisonNeOperatorFlow } from "./operators-comparison-helpers.ts";

describe("e2e TestOperatorComparison (ne)", () => {
  it("executes one comparison ne operator flow with equal encrypted inputs", async () => {
    await expectComparisonNeOperatorFlow({
      firstValue: 151,
      secondValue: 151,
    });
  });

  it("documents current mock limitation for unequal encrypted inputs", async () => {
    // TODO(#phase-4-e2e): Expect 1n here once the test runtime emits distinct
    // encrypted handles instead of always returning ZeroHash placeholders.
    await expectComparisonNeOperatorFlow({
      firstValue: 151,
      secondValue: 233,
    });
  });
});
