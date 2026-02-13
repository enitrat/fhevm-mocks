import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import type {
  HardhatFhevmRuntimeDebugger,
  HardhatFhevmRuntimeEnvironment,
} from "../types.js";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;

export class FhevmEnvironment {
  public readonly externalFhevmApi: HardhatFhevmRuntimeEnvironment;

  public constructor(_hre: HardhatRuntimeEnvironment) {
    const debuggerApi: HardhatFhevmRuntimeDebugger = {
      async decryptEbool() {
        return false;
      },
      async decryptEuint() {
        return 0n;
      },
      async decryptEaddress() {
        return ZERO_ADDRESS;
      },
    };

    this.externalFhevmApi = {
      isMock: true,
      debugger: debuggerApi,
      async initializeCLIApi() {},
      parseCoprocessorEvents() {
        return [];
      },
      computeTransactionHCU() {
        return {
          totalCost: 0n,
        };
      },
      async userDecrypt() {
        return {};
      },
      async publicDecrypt() {
        return [];
      },
    };
  }
}
