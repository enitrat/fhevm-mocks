import { describe, it } from "node:test";

import { expectComparisonGeOperatorFlow } from "./operators-comparison-helpers.ts";

describe("e2e TestOperatorComparison (ge)", () => {
  it("executes one comparison ge operator flow with ordered encrypted inputs", async () => {
    await expectComparisonGeOperatorFlow({
      firstValue: 223,
      secondValue: 17,
    });
  });

  it("documents current mock limitation for reverse-ordered encrypted inputs", async () => {
    // TODO(#phase-4-e2e): Expect 0n here once the test runtime emits distinct
    // encrypted handles instead of always returning ZeroHash placeholders.
    await expectComparisonGeOperatorFlow({
      firstValue: 17,
      secondValue: 223,
    });
  });
});
