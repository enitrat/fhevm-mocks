import "./type-extensions.js";

import type { HardhatPlugin } from "hardhat/types/plugins";
import { fhevmTasks } from "./internal/tasks/index.js";

const hardhatPlugin: HardhatPlugin = {
  id: "fhevm-hardhat-plugin-v3",
  hookHandlers: {
    config: () => import("./internal/hook-handlers/config.js"),
    hre: () => import("./internal/hook-handlers/hre.js"),
    network: () => import("./internal/hook-handlers/network.js"),
  },
  tasks: fhevmTasks,
  npmPackage: "@fhevm/hardhat-plugin-v3",
  dependencies: () => [import("@nomicfoundation/hardhat-ethers")],
};

export type * from "./types.js";

export default hardhatPlugin;
