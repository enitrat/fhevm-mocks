import type { HardhatUserConfig } from "hardhat/config";

import fhevmHardhatPlugin from "../../../src/index.js";

const config: HardhatUserConfig = {
  plugins: [fhevmHardhatPlugin],
  solidity: "0.8.28",
};

export default config;
