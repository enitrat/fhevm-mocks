import { describe, it } from "node:test";

import { expectComparisonGtOperatorFlow } from "./operators-comparison-helpers.ts";

describe("e2e TestOperatorComparison (gt)", () => {
  it("documents current mock limitation for ordered encrypted inputs", async () => {
    // TODO(#phase-4-e2e): Expect 1n here once the test runtime emits distinct
    // encrypted handles instead of always returning ZeroHash placeholders.
    await expectComparisonGtOperatorFlow({
      firstValue: 244,
      secondValue: 204,
    });
  });

  it("executes one comparison gt operator flow with reverse-ordered encrypted inputs", async () => {
    await expectComparisonGtOperatorFlow({
      firstValue: 204,
      secondValue: 244,
    });
  });
});
