import type { HardhatUserConfig } from "hardhat/config";

import fhevmHardhatPlugin from "../../../src/index.js";

const config: HardhatUserConfig = {
  plugins: [fhevmHardhatPlugin],
};

export default config;
