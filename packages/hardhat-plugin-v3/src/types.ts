export type FhevmScalar = bigint | boolean | string;

export interface HardhatFhevmRuntimeDebugger {
  decryptEbool(handleBytes32: string | bigint | number): Promise<boolean>;
  decryptEuint(handleBytes32: string | bigint | number): Promise<bigint>;
  decryptEaddress(handleBytes32: string | bigint | number): Promise<`0x${string}`>;
}

export interface HardhatFhevmRuntimeEnvironment {
  readonly isMock: boolean;
  readonly debugger: HardhatFhevmRuntimeDebugger;

  initializeCLIApi(): Promise<void>;
  parseCoprocessorEvents(logs: readonly unknown[] | null | undefined): readonly unknown[];
  computeTransactionHCU(transactionReceipt: unknown): {
    readonly totalCost: bigint;
  };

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

  publicDecrypt(handles: readonly (string | Uint8Array)[]): Promise<readonly FhevmScalar[]>;
}
