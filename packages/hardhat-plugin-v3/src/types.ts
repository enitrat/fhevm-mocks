/**
 * Scalar values returned by mock FHE decrypt operations.
 */
export type FhevmScalar = bigint | boolean | string;

/**
 * Debug-only decryption helpers exposed by the mock FHE runtime.
 */
export interface HardhatFhevmRuntimeDebugger {
  /**
   * Decrypt an encrypted boolean handle.
   */
  decryptEbool(handleBytes32: string | bigint | number): Promise<boolean>;
  /**
   * Decrypt an encrypted unsigned integer handle.
   */
  decryptEuint(handleBytes32: string | bigint | number): Promise<bigint>;
  /**
   * Decrypt an encrypted address handle.
   */
  decryptEaddress(handleBytes32: string | bigint | number): Promise<`0x${string}`>;
}

/**
 * Runtime API injected into `hre.fhevm` by the plugin.
 */
export interface HardhatFhevmRuntimeEnvironment {
  readonly isMock: boolean;
  readonly debugger: HardhatFhevmRuntimeDebugger;

  /**
   * Performs asynchronous runtime initialization.
   */
  initializeCLIApi(): Promise<void>;
  /**
   * Parses coprocessor logs into plugin-specific events.
   */
  parseCoprocessorEvents(logs: readonly unknown[] | null | undefined): readonly unknown[];
  /**
   * Computes HCU usage for a transaction receipt.
   */
  computeTransactionHCU(transactionReceipt: unknown): {
    readonly totalCost: bigint;
  };

  /**
   * Decrypts user-scoped handles using relayer credentials.
   */
  userDecrypt(
    handles: readonly unknown[],
    privateKey: string,
    publicKey: string,
    signature: string,
    contractAddresses: readonly string[],
    userAddress: string,
    startTimestamp: string | number,
    durationDays: string | number,
  ): Promise<Record<string, FhevmScalar>>;

  /**
   * Decrypts public handles without user credentials.
   */
  publicDecrypt(handles: readonly (string | Uint8Array)[]): Promise<readonly FhevmScalar[]>;
}
