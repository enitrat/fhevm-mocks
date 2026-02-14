import { describe, it } from "node:test";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  runBinaryEboolOperatorScenario,
} from "./operator-scenarios.ts";

describe("e2e operators ge_euint8_euint8", () => {
  it("decrypts true clear result for encrypted euint8 >= euint8", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment, networkConnection }) => {
        await runBinaryEboolOperatorScenario({
          hardhatRuntimeEnvironment,
          networkConnection,
          contractName: "TestOperatorGe",
          operatorMethodName: "ge_euint8_euint8",
          leftOperand: 233n,
          rightOperand: 151n,
          expectedResult: true,
        });
      },
    );
  });
});
