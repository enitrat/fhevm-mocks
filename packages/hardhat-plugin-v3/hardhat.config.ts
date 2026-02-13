import { defineConfig } from "hardhat/config";

const MNEMONIC: string =
  process.env["MNEMONIC"] ?? "test test test test test test test test test test test junk";
const INFURA_API_KEY: string =
  process.env["INFURA_API_KEY"] ?? "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz";
const HAS_MNEMONIC = process.env["MNEMONIC"] !== undefined;

const config = defineConfig({
  solidity: {
    version: "0.8.28",
    settings: {
      metadata: {
        bytecodeHash: "none",
      },
      optimizer: {
        enabled: true,
        runs: 800,
      },
      evmVersion: "cancun",
    },
  },
  networks: {
    hardhat: {
      type: "edr-simulated",
      accounts: {
        ...(HAS_MNEMONIC ? { mnemonic: MNEMONIC } : {}),
      },
    },
    anvil: {
      type: "http",
      url: "http://127.0.0.1:8545",
      accounts: {
        mnemonic: "test test test test test test test test test test test junk",
        count: 10,
      },
    },
    sepolia: {
      type: "http",
      accounts: {
        count: 10,
        mnemonic: MNEMONIC,
        path: "m/44'/60'/0'/0",
      },
      url: "https://sepolia.infura.io/v3/" + INFURA_API_KEY,
      chainId: 11155111,
    },
  },
});

export default config;
