import type {
  CoprocessorConfig,
  CoprocessorEvent,
  FhevmHandleCoder,
  FhevmPublicDecryptOptions,
  FhevmTypeEuint,
  FhevmUserDecryptOptions,
} from "@fhevm/mock-utils";
import type {
  EventLog,
  Interface,
  Log,
  Signer,
  TransactionReceipt,
} from "ethers";

/**
 * Scalar values returned by mock FHE decrypt operations.
 */
export type FhevmScalar = bigint | boolean | string;

/**
 * User identity accepted by decrypt methods.
 */
export type HardhatFhevmUserContext = Signer | string;

/**
 * Hardware compute-unit accounting summary for a transaction.
 */
export type HardhatFhevmTransactionHCUInfo = {
  readonly totalCost: bigint;
};

/**
 * Relayer keypair used for signing user decrypt payloads.
 */
export type HardhatFhevmKeypair = {
  readonly publicKey: string;
  readonly privateKey: string;
};

/**
 * Relayer metadata returned by the mock runtime.
 */
export type HardhatFhevmRelayerMetadata = {
  readonly version: string;
  readonly chainId: number;
  readonly gatewayChainId: number;
  readonly ACLAddress: string;
  readonly CoprocessorAddress: string;
  readonly KMSVerifierAddress: string;
  readonly InputVerifierAddress: string;
  readonly relayerSignerAddress: string;
};

/**
 * Parsed contract error details produced by fhevm error decoding.
 */
export type HardhatFhevmParsedError = {
  readonly shortMessage?: string;
  readonly message?: string;
  readonly type?: string;
  readonly name?: string;
};

/**
 * Minimum error shape required for plugin-side parsing.
 */
export type HardhatFhevmErrorLike = {
  readonly message: string;
  readonly shortMessage?: string;
  readonly type?: string;
  readonly name?: string;
};

/**
 * Handle/contract tuple consumed by user decrypt requests.
 */
export type HardhatFhevmUserDecryptHandleContractPair = {
  readonly handle: string | Uint8Array;
  readonly contractAddress: string;
};

/**
 * Full payload passed to the relayer-backed user decrypt endpoint.
 */
export type HardhatFhevmUserDecryptRequest = {
  readonly handles: readonly HardhatFhevmUserDecryptHandleContractPair[];
  readonly privateKey: string;
  readonly publicKey: string;
  readonly signature: string;
  readonly contractAddresses: readonly string[];
  readonly userAddress: string;
  readonly startTimestamp: string | number;
  readonly durationDays: string | number;
};

/**
 * Typed data payload used to build relayer signatures for user decrypt.
 */
export type HardhatFhevmUserDecryptEIP712 = {
  readonly publicKey: string;
  readonly contractAddresses: readonly string[];
  readonly startTimestamp: string | number;
  readonly durationDays: string | number;
};

/**
 * Builder used to pack clear values and produce encrypted handles + input proof.
 */
export interface HardhatFhevmEncryptedInput {
  /**
   * Appends an 8-bit unsigned integer input.
   */
  add8(value: number | bigint): HardhatFhevmEncryptedInput;
  /**
   * Appends a 16-bit unsigned integer input.
   */
  add16(value: number | bigint): HardhatFhevmEncryptedInput;
  /**
   * Appends a 32-bit unsigned integer input.
   */
  add32(value: number | bigint): HardhatFhevmEncryptedInput;
  /**
   * Appends a 64-bit unsigned integer input.
   */
  add64(value: number | bigint): HardhatFhevmEncryptedInput;
  /**
   * Appends a 128-bit unsigned integer input.
   */
  add128(value: number | bigint): HardhatFhevmEncryptedInput;
  /**
   * Appends a 256-bit unsigned integer input.
   */
  add256(value: number | bigint): HardhatFhevmEncryptedInput;
  /**
   * Appends a boolean input.
   */
  addBool(value: number | bigint | boolean): HardhatFhevmEncryptedInput;
  /**
   * Appends an address input.
   */
  addAddress(value: string): HardhatFhevmEncryptedInput;
  /**
   * Encrypts all queued inputs and returns handles with the corresponding proof.
   */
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
 * Runtime API injected into `networkConnection.fhevm` by the plugin.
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
  parseCoprocessorEvents(
    logs: readonly (EventLog | Log)[] | null | undefined,
  ): readonly CoprocessorEvent[];
  /**
   * Computes HCU usage for a transaction receipt.
   */
  computeTransactionHCU(
    transactionReceipt: TransactionReceipt,
  ): HardhatFhevmTransactionHCUInfo;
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
  getCoprocessorConfig(contractAddress: string): Promise<CoprocessorConfig>;
  /**
   * Returns relayer metadata used for decryption and compatibility checks.
   */
  getRelayerMetadata(): Promise<HardhatFhevmRelayerMetadata>;
  /**
   * Builds chai matcher args for asserting custom fhevm contract errors.
   */
  revertedWithCustomErrorArgs(
    contractName: string,
    customErrorName: string,
  ): readonly [{ readonly interface: Interface }, string];
  /**
   * Attempts to decode fhevm-specific errors into a readable structure.
   */
  tryParseFhevmError(
    error: HardhatFhevmErrorLike,
    options?: {
      readonly encryptedInput?: HardhatFhevmEncryptedInput;
      readonly out?: "stderr" | "stdout" | "console";
    },
  ): Promise<HardhatFhevmParsedError | undefined>;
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
  ): HardhatFhevmUserDecryptEIP712;
  /**
   * Generates a keypair for mock relayer interactions.
   */
  generateKeypair(): HardhatFhevmKeypair;

  /**
   * Decrypts user-scoped handles using relayer credentials.
   */
  userDecrypt(
    userDecryptRequest: HardhatFhevmUserDecryptRequest,
  ): Promise<Record<string, FhevmScalar>>;

  /**
   * Decrypts public handles without user credentials.
   */
  publicDecrypt(
    handles: readonly (string | Uint8Array)[],
  ): Promise<readonly FhevmScalar[]>;
  /**
   * Decrypts an encrypted boolean handle with user context.
   */
  userDecryptEbool(
    handleBytes32: string,
    contractAddress: string,
    user: HardhatFhevmUserContext,
    options?: FhevmUserDecryptOptions,
  ): Promise<boolean>;
  /**
   * Decrypts an encrypted boolean handle without user context.
   */
  publicDecryptEbool(
    handleBytes32: string,
    options?: FhevmPublicDecryptOptions,
  ): Promise<boolean>;
  /**
   * Decrypts an encrypted unsigned integer handle with user context.
   */
  userDecryptEuint(
    fhevmType: FhevmTypeEuint,
    handleBytes32: string,
    contractAddress: string,
    user: HardhatFhevmUserContext,
    options?: FhevmUserDecryptOptions,
  ): Promise<bigint>;
  /**
   * Decrypts an encrypted unsigned integer handle without user context.
   */
  publicDecryptEuint(
    fhevmType: FhevmTypeEuint,
    handleBytes32: string,
    options?: FhevmPublicDecryptOptions,
  ): Promise<bigint>;
  /**
   * Decrypts an encrypted address handle with user context.
   */
  userDecryptEaddress(
    handleBytes32: string,
    contractAddress: string,
    user: HardhatFhevmUserContext,
    options?: FhevmUserDecryptOptions,
  ): Promise<string>;
  /**
   * Decrypts an encrypted address handle without user context.
   */
  publicDecryptEaddress(
    handleBytes32: string,
    options?: FhevmPublicDecryptOptions,
  ): Promise<string>;
}
