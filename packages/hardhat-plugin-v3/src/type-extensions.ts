import "hardhat/types/hre";

import type { HardhatFhevmRuntimeEnvironment } from "./types.js";

declare module "hardhat/types/hre" {
  interface HardhatRuntimeEnvironment {
    fhevm: HardhatFhevmRuntimeEnvironment;
  }
}
