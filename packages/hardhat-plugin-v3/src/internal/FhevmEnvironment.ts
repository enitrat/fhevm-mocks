import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import { FhevmHandleCoder } from "@fhevm/mock-utils";
import { Interface } from "ethers";

import type {
  HardhatFhevmRuntimeDebugger,
  HardhatFhevmRuntimeEnvironment,
} from "../types.js";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;
const ZERO_HASH =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;

export class FhevmEnvironment {
  public readonly externalFhevmApi: HardhatFhevmRuntimeEnvironment;

  public constructor(_hre: HardhatRuntimeEnvironment) {
    const debuggerApi: HardhatFhevmRuntimeDebugger = {
      createHandleCoder() {
        return new FhevmHandleCoder(ZERO_ADDRESS, 31337);
      },
      async createDecryptionSignatures(
        handlesBytes32Hex: string[],
        _clearTextValues: (bigint | string | boolean)[],
      ) {
        return handlesBytes32Hex.map(() => ZERO_HASH);
      },
      async decryptEbool() {
        return false;
      },
      async decryptEuint() {
        return 0n;
      },
      async decryptEaddress() {
        return ZERO_ADDRESS;
      },
    };

    this.externalFhevmApi = {
      isMock: true,
      debugger: debuggerApi,
      async initializeCLIApi() {},
      parseCoprocessorEvents() {
        return [];
      },
      computeTransactionHCU() {
        return {
          totalCost: 0n,
        };
      },
      async assertCoprocessorInitialized() {},
      async getCoprocessorConfig() {
        return {
          ACLAddress: ZERO_ADDRESS,
          CoprocessorAddress: ZERO_ADDRESS,
          KMSVerifierAddress: ZERO_ADDRESS,
        };
      },
      async getRelayerMetadata() {
        return {
          version: "0.0.0",
          chainId: 31337,
          gatewayChainId: 31337,
          ACLAddress: ZERO_ADDRESS,
          CoprocessorAddress: ZERO_ADDRESS,
          KMSVerifierAddress: ZERO_ADDRESS,
          InputVerifierAddress: ZERO_ADDRESS,
          relayerSignerAddress: ZERO_ADDRESS,
        };
      },
      revertedWithCustomErrorArgs(_contractName: string, customErrorName: string) {
        return [{ interface: new Interface([]) }, customErrorName] as const;
      },
      async tryParseFhevmError() {
        return undefined;
      },
      createEncryptedInput() {
        const values: unknown[] = [];

        return {
          add8(value: unknown) {
            values.push(value);
          },
          add16(value: unknown) {
            values.push(value);
          },
          add32(value: unknown) {
            values.push(value);
          },
          add64(value: unknown) {
            values.push(value);
          },
          add128(value: unknown) {
            values.push(value);
          },
          add256(value: unknown) {
            values.push(value);
          },
          addBool(value: unknown) {
            values.push(value);
          },
          addAddress(value: unknown) {
            values.push(value);
          },
          async encrypt() {
            return {
              handles: values.map(() => ZERO_HASH),
              inputProof: ZERO_HASH,
            };
          },
        };
      },
      createEIP712(
        publicKey: string,
        contractAddresses: readonly string[],
        startTimestamp: string | number,
        durationDays: string | number,
      ) {
        return {
          publicKey,
          contractAddresses,
          startTimestamp,
          durationDays,
        };
      },
      generateKeypair() {
        return {
          publicKey: ZERO_HASH,
          privateKey: ZERO_HASH,
        };
      },
      async userDecrypt() {
        return {};
      },
      async publicDecrypt() {
        return [];
      },
      async userDecryptEbool() {
        return false;
      },
      async publicDecryptEbool() {
        return false;
      },
      async userDecryptEuint() {
        return 0n;
      },
      async publicDecryptEuint() {
        return 0n;
      },
      async userDecryptEaddress() {
        return ZERO_ADDRESS;
      },
      async publicDecryptEaddress() {
        return ZERO_ADDRESS;
      },
    };
  }
}
