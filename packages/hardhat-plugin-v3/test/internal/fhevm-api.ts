import { FhevmHandleCoder } from "@fhevm/mock-utils";
import { Interface } from "ethers";

import type { HardhatFhevmRuntimeEnvironment } from "../../src/types.ts";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;
const ZERO_PRIVATE_KEY =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;
const DEFAULT_RELAYER_METADATA = {
  version: "0.0.0",
  chainId: 31337,
  gatewayChainId: 31337,
  ACLAddress: ZERO_ADDRESS,
  CoprocessorAddress: ZERO_ADDRESS,
  KMSVerifierAddress: ZERO_ADDRESS,
  InputVerifierAddress: ZERO_ADDRESS,
  relayerSignerAddress: ZERO_ADDRESS,
} as const;
const DEFAULT_COPROCESSOR_CONFIG = {
  ACLAddress: ZERO_ADDRESS,
  CoprocessorAddress: ZERO_ADDRESS,
  KMSVerifierAddress: ZERO_ADDRESS,
} as const;

export function createMockFhevmApi(
  overrides: Partial<HardhatFhevmRuntimeEnvironment> = {},
): HardhatFhevmRuntimeEnvironment {
  return {
    isMock: true,
    debugger: {
      createHandleCoder() {
        return new FhevmHandleCoder(ZERO_ADDRESS, 31337);
      },
      async createDecryptionSignatures() {
        return [];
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
    },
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
      return DEFAULT_COPROCESSOR_CONFIG;
    },
    async getRelayerMetadata() {
      return DEFAULT_RELAYER_METADATA;
    },
    revertedWithCustomErrorArgs(_contractName: string, customErrorName: string) {
      return [{ interface: new Interface([]) }, customErrorName] as const;
    },
    async tryParseFhevmError() {
      return undefined;
    },
    createEncryptedInput() {
      const builder = {
        add8() {
          return builder;
        },
        add16() {
          return builder;
        },
        add32() {
          return builder;
        },
        add64() {
          return builder;
        },
        add128() {
          return builder;
        },
        add256() {
          return builder;
        },
        addBool() {
          return builder;
        },
        addAddress() {
          return builder;
        },
        async encrypt() {
          return {
            handles: [],
            inputProof: new Uint8Array(),
          };
        },
      };

      return builder;
    },
    createEIP712(
      publicKey,
      contractAddresses,
      startTimestamp,
      durationDays,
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
        publicKey: ZERO_PRIVATE_KEY,
        privateKey: ZERO_PRIVATE_KEY,
      };
    },
    async userDecrypt(_userDecryptRequest) {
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
    ...overrides,
  };
}
