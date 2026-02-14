import { describe, it } from "node:test";

import { expectComparisonLtOperatorFlow } from "./operators-comparison-helpers.ts";

describe("e2e TestOperatorComparison (lt)", () => {
  it("documents current mock limitation for ordered encrypted inputs", async () => {
    // TODO(#phase-4-e2e): Expect 1n here once the test runtime emits distinct
    // encrypted handles instead of always returning ZeroHash placeholders.
    await expectComparisonLtOperatorFlow({
      firstValue: 25,
      secondValue: 177,
    });
  });

  it("executes one comparison lt operator flow with reverse-ordered encrypted inputs", async () => {
    await expectComparisonLtOperatorFlow({
      firstValue: 177,
      secondValue: 25,
    });
  });
});
