import { describe, it } from "node:test";

import { expectComparisonLeOperatorFlow } from "./operators-comparison-helpers.ts";

describe("e2e TestOperatorComparison (le)", () => {
  it("executes one comparison le operator flow with ordered encrypted inputs", async () => {
    await expectComparisonLeOperatorFlow({
      firstValue: 25,
      secondValue: 177,
    });
  });

  it("documents current mock limitation for reverse-ordered encrypted inputs", async () => {
    // TODO(#phase-4-e2e): Expect 0n here once the test runtime emits distinct
    // encrypted handles instead of always returning ZeroHash placeholders.
    await expectComparisonLeOperatorFlow({
      firstValue: 177,
      secondValue: 25,
    });
  });
});
