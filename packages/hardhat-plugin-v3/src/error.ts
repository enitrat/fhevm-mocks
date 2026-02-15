import { HardhatPluginError } from "@nomicfoundation/hardhat-errors";

const FHEVM_HARDHAT_PLUGIN_ID = "@fhevm/hardhat-plugin-v3" as const;

/**
 * Plugin-scoped error used for fhevm hardhat plugin failures.
 */
export class HardhatFhevmError extends HardhatPluginError {
  /**
   * Builds an fhevm hardhat error with an optional parent cause.
   */
  public constructor(message: string, parent?: Error) {
    super(FHEVM_HARDHAT_PLUGIN_ID, message, parent);
  }
}
