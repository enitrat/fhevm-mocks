import { HardhatPluginError } from "@nomicfoundation/hardhat-errors";

const FHEVM_HARDHAT_PLUGIN_ID = "@fhevm/hardhat-plugin-v3" as const;

export class HardhatFhevmError extends HardhatPluginError {
  public constructor(message: string, parent?: Error) {
    super(FHEVM_HARDHAT_PLUGIN_ID, message, parent);
  }
}
