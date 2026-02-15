import "hardhat/types/network";
import type {
  ChainType,
  DefaultChainType,
} from "hardhat/types/network";

import type { HardhatFhevmRuntimeEnvironment } from "./types.js";

declare module "hardhat/types/network" {
  interface NetworkConnection<
    ChainTypeT extends ChainType | string = DefaultChainType,
  > {
    fhevm: HardhatFhevmRuntimeEnvironment;
  }
}
