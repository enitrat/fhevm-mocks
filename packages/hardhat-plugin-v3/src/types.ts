import type { FhevmHandleCoder, FhevmTypeEuint } from "@fhevm/mock-utils";

/**
 * Scalar values returned by mock FHE decrypt operations.
 */
export type FhevmScalar = bigint | boolean | string;

/**
 * Builder used to pack clear values and produce encrypted handles + input proof.
 */
export interface HardhatFhevmEncryptedInput {
  add8(value: number | bigint): HardhatFhevmEncryptedInput;
  add16(value: number | bigint): HardhatFhevmEncryptedInput;
  add32(value: number | bigint): HardhatFhevmEncryptedInput;
  add64(value: number | bigint): HardhatFhevmEncryptedInput;
  add128(value: number | bigint): HardhatFhevmEncryptedInput;
  add256(value: number | bigint): HardhatFhevmEncryptedInput;
  addBool(value: number | bigint | boolean): HardhatFhevmEncryptedInput;
  addAddress(value: string): HardhatFhevmEncryptedInput;
  encrypt(): Promise<{
    readonly handles: readonly Uint8Array[];
    readonly inputProof: Uint8Array;
  }>;
}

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
  /**
   * Indicates that this runtime is backed by the mock FHE implementation.
   */
  readonly isMock: boolean;
  /**
   * Debug helpers for deterministic handle and signature generation.
   */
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
   * Verifies that the target contract has been initialized with a coprocessor.
   */
  assertCoprocessorInitialized(
    contract: string,
    contractName?: string,
  ): Promise<void>;
  /**
   * Reads deployed coprocessor contract addresses for the target contract.
   */
  getCoprocessorConfig(contractAddress: string): Promise<{
    readonly ACLAddress: string;
    readonly CoprocessorAddress: string;
    readonly KMSVerifierAddress: string;
  }>;
  /**
   * Returns relayer metadata used for decryption and compatibility checks.
   */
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
  /**
   * Builds chai matcher args for asserting custom fhevm contract errors.
   */
  revertedWithCustomErrorArgs(
    contractName: string,
    customErrorName: string,
  ): readonly [{ readonly interface: unknown }, string];
  /**
   * Attempts to decode fhevm-specific errors into a readable structure.
   */
  tryParseFhevmError(
    error: unknown,
    options?: {
      readonly encryptedInput?: unknown;
      readonly out?: "stderr" | "stdout" | "console";
    },
  ): Promise<unknown | undefined>;
  /**
   * Synchronizes mock coprocessor state after an `evm_revert` snapshot restore.
   */
  handleEvmRevert(newBlockNumber: number): Promise<void>;
  /**
   * Starts constructing encrypted input payloads for a contract and user.
   */
  createEncryptedInput(
    contractAddress: string,
    userAddress: string,
  ): HardhatFhevmEncryptedInput;
  /**
   * Produces the EIP-712 payload required by relayer user decrypt requests.
   */
  createEIP712(
    publicKey: string,
    contractAddresses: readonly string[],
    startTimestamp: string | number,
    durationDays: string | number,
  ): Record<string, unknown>;
  /**
   * Generates a keypair for mock relayer interactions.
   */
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
  /**
   * Decrypts an encrypted boolean handle with user context.
   */
  userDecryptEbool(
    handleBytes32: string,
    contractAddress: string,
    user: unknown,
    options?: unknown,
  ): Promise<boolean>;
  /**
   * Decrypts an encrypted boolean handle without user context.
   */
  publicDecryptEbool(handleBytes32: string, options?: unknown): Promise<boolean>;
  /**
   * Decrypts an encrypted unsigned integer handle with user context.
   */
  userDecryptEuint(
    fhevmType: FhevmTypeEuint,
    handleBytes32: string,
    contractAddress: string,
    user: unknown,
    options?: unknown,
  ): Promise<bigint>;
  /**
   * Decrypts an encrypted unsigned integer handle without user context.
   */
  publicDecryptEuint(
    fhevmType: FhevmTypeEuint,
    handleBytes32: string,
    options?: unknown,
  ): Promise<bigint>;
  /**
   * Decrypts an encrypted address handle with user context.
   */
  userDecryptEaddress(
    handleBytes32: string,
    contractAddress: string,
    user: unknown,
    options?: unknown,
  ): Promise<string>;
  /**
   * Decrypts an encrypted address handle without user context.
   */
  publicDecryptEaddress(handleBytes32: string, options?: unknown): Promise<string>;
}
