import { describe, it } from "node:test";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  runBinaryEuint8OperatorScenario,
} from "./operator-scenarios.ts";

describe("e2e operators or_euint8_euint8", () => {
  it("decrypts concrete clear result for encrypted euint8 | euint8", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        await runBinaryEuint8OperatorScenario({
          hardhatRuntimeEnvironment,
          networkConnection,
          contractName: "TestOperatorOr",
          operatorMethodName: "or_euint8_euint8",
          leftOperand: 119n,
          rightOperand: 37n,
          expectedResult: 119n,
        });
      },
    );
  });
});
