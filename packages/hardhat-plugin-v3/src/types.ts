import type { FhevmHandleCoder, FhevmTypeEuint } from "@fhevm/mock-utils";

/**
 * Scalar values returned by mock FHE decrypt operations.
 */
export type FhevmScalar = bigint | boolean | string;

/**
 * Debug-only decryption helpers exposed by the mock FHE runtime.
 */
export interface HardhatFhevmRuntimeDebugger {
  /**
   * Builds a local handle coder for deterministic handle derivation.
   */
  createHandleCoder(): FhevmHandleCoder;
  /**
   * Creates mock decryption signatures for the provided clear text values.
   */
  createDecryptionSignatures(
    handlesBytes32Hex: string[],
    clearTextValues: (bigint | string | boolean)[],
  ): Promise<string[]>;
  /**
   * Decrypt an encrypted boolean handle.
   */
  decryptEbool(handleBytes32: string | bigint | number): Promise<boolean>;
  /**
   * Decrypt an encrypted unsigned integer handle.
   */
  decryptEuint(
    fhevmType: FhevmTypeEuint,
    handleBytes32: string | bigint | number,
  ): Promise<bigint>;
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
  assertCoprocessorInitialized(
    contract: string,
    contractName?: string,
  ): Promise<void>;
  getCoprocessorConfig(contractAddress: string): Promise<{
    readonly ACLAddress: string;
    readonly CoprocessorAddress: string;
    readonly KMSVerifierAddress: string;
  }>;
  getRelayerMetadata(): Promise<{
    readonly version: string;
    readonly chainId: number;
    readonly gatewayChainId: number;
    readonly ACLAddress: string;
    readonly CoprocessorAddress: string;
    readonly KMSVerifierAddress: string;
    readonly InputVerifierAddress: string;
    readonly relayerSignerAddress: string;
  }>;
  revertedWithCustomErrorArgs(
    contractName: string,
    customErrorName: string,
  ): readonly [{ readonly interface: unknown }, string];
  tryParseFhevmError(
    error: unknown,
    options?: {
      readonly encryptedInput?: unknown;
      readonly out?: "stderr" | "stdout" | "console";
    },
  ): Promise<unknown | undefined>;
  createEncryptedInput(contractAddress: string, userAddress: string): unknown;
  createEIP712(
    publicKey: string,
    contractAddresses: readonly string[],
    startTimestamp: string | number,
    durationDays: string | number,
  ): Record<string, unknown>;
  generateKeypair(): {
    readonly publicKey: string;
    readonly privateKey: string;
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
  userDecryptEbool(
    handleBytes32: string,
    contractAddress: string,
    user: unknown,
    options?: unknown,
  ): Promise<boolean>;
  publicDecryptEbool(handleBytes32: string, options?: unknown): Promise<boolean>;
  userDecryptEuint(
    fhevmType: FhevmTypeEuint,
    handleBytes32: string,
    contractAddress: string,
    user: unknown,
    options?: unknown,
  ): Promise<bigint>;
  publicDecryptEuint(
    fhevmType: FhevmTypeEuint,
    handleBytes32: string,
    options?: unknown,
  ): Promise<bigint>;
  userDecryptEaddress(
    handleBytes32: string,
    contractAddress: string,
    user: unknown,
    options?: unknown,
  ): Promise<string>;
  publicDecryptEaddress(handleBytes32: string, options?: unknown): Promise<string>;
}
