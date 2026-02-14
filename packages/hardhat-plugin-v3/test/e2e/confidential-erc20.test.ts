import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MockFhevmInstance } from "@fhevm/mock-utils";
import { AbiCoder, hexlify, id, zeroPadValue } from "ethers";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import {
  attachConfidentialERC20Fixture,
  deployConfidentialERC20Fixture,
  userDecryptAllowance,
  userDecryptBalance,
  type E2EFixtureSigner,
  type TestConfidentialERC20MintableContract,
} from "./confidential-erc20.fixture.ts";
import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  LOCAL_ACL_ADDRESS,
  setupMockInfrastructure,
} from "./mock-fhevm-infrastructure.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  getRequiredSignerAtIndex,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";
import { isRecord } from "./type-guards.ts";

const TOKEN_NAME = "Naraggara";
const TOKEN_SYMBOL = "NARA";
const NULL_ADDRESS = "0x0000000000000000000000000000000000000000";
const TRANSFER_EVENT_TOPIC = id("Transfer(address,address,uint256)");
const APPROVAL_EVENT_TOPIC = id("Approval(address,address,uint256)");
const MINT_EVENT_TOPIC = id("Mint(address,uint64)");
const ERC20_EVENT_PLACEHOLDER = (1n << 256n) - 1n;
const EVENT_DATA_CODER = AbiCoder.defaultAbiCoder();

type ConfidentialERC20FixtureContext = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly networkConnection: Awaited<
    ReturnType<HardhatRuntimeEnvironment["network"]["connect"]>
  >;
  readonly signers: {
    readonly alice: E2EFixtureSigner;
    readonly bob: E2EFixtureSigner;
    readonly carol: E2EFixtureSigner;
  };
  readonly confidentialERC20: TestConfidentialERC20MintableContract;
  readonly confidentialERC20Address: string;
};

async function withConfidentialERC20Fixture(
  run: (params: ConfidentialERC20FixtureContext) => Promise<void>,
): Promise<void> {
  await withE2EFixtureNetworkConnection(
    async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const { alice } = await setupMockInfrastructure(networkConnection);
      const bob = await getRequiredSignerAtIndex(networkConnection, 1);
      const carol = await getRequiredSignerAtIndex(networkConnection, 2);
      const { contract, contractAddress } = await deployConfidentialERC20Fixture(
        hardhatRuntimeEnvironment,
        networkConnection,
        alice,
        TOKEN_NAME,
        TOKEN_SYMBOL,
        alice.address,
      );

      await run({
        hardhatRuntimeEnvironment,
        networkConnection,
        signers: {
          alice,
          bob,
          carol,
        },
        confidentialERC20: contract,
        confidentialERC20Address: contractAddress,
      });
    },
  );
}

async function getConfidentialERC20AsSigner(
  networkConnection: Awaited<ReturnType<HardhatRuntimeEnvironment["network"]["connect"]>>,
  signer: E2EFixtureSigner,
  confidentialERC20Address: string,
): Promise<TestConfidentialERC20MintableContract> {
  return attachConfidentialERC20Fixture(
    networkConnection,
    signer,
    confidentialERC20Address,
  );
}

async function createEncryptedUint64Input(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  tokenAddress: string,
  userAddress: string,
  value: bigint,
): Promise<{
  readonly handle: string;
  readonly inputProof: string;
}> {
  const inputBuilder = hardhatRuntimeEnvironment["fhevm"].createEncryptedInput(
    tokenAddress,
    userAddress,
  );
  inputBuilder.add64(value);
  const encryptedInput = await inputBuilder.encrypt();
  const handle = getRequiredArrayValue(
    encryptedInput["handles"],
    0,
    "Expected first encrypted input handle",
  );

  return {
    handle: hexlify(handle),
    inputProof: hexlify(encryptedInput["inputProof"]),
  };
}

type ParsedLog = {
  readonly topics: readonly string[];
  readonly data: string;
};

function parseReceiptLogs(receipt: unknown): readonly ParsedLog[] {
  if (isRecord(receipt) === false) {
    throw new Error("Expected transaction receipt object");
  }

  const logs = receipt["logs"];
  if (Array.isArray(logs) === false) {
    throw new Error("Expected transaction receipt logs");
  }

  return logs.map((logCandidate, index) => {
    if (isRecord(logCandidate) === false) {
      throw new Error(`Expected receipt log ${index} object`);
    }

    const topicsCandidate = logCandidate["topics"];
    const dataCandidate = logCandidate["data"];
    if (Array.isArray(topicsCandidate) === false) {
      throw new Error(`Expected receipt log ${index} topics array`);
    }
    if (typeof dataCandidate !== "string") {
      throw new Error(`Expected receipt log ${index} data string`);
    }

    const topics = topicsCandidate.map((topicCandidate, topicIndex) => {
      if (typeof topicCandidate !== "string") {
        throw new Error(`Expected receipt log ${index} topic ${topicIndex} string`);
      }

      return topicCandidate;
    });

    return {
      topics,
      data: dataCandidate,
    };
  });
}

function decodeUint256FromLog(log: ParsedLog): bigint {
  const decodedValues = EVENT_DATA_CODER.decode(["uint256"], log["data"]);
  const decodedValue = decodedValues[0];

  if (typeof decodedValue !== "bigint") {
    throw new Error("Expected decoded uint256 event data");
  }

  return decodedValue;
}

function decodeUint64FromLog(log: ParsedLog): bigint {
  const decodedValues = EVENT_DATA_CODER.decode(["uint64"], log["data"]);
  const decodedValue = decodedValues[0];

  if (typeof decodedValue !== "bigint") {
    throw new Error("Expected decoded uint64 event data");
  }

  return decodedValue;
}

function normalizeTopic(value: string): string {
  return value.toLowerCase();
}

function getAddressTopic(address: string): string {
  return normalizeTopic(zeroPadValue(address, 32));
}

function findRequiredEventLog(
  receipt: unknown,
  eventTopic: string,
  indexedAddresses: readonly string[],
): ParsedLog {
  const normalizedEventTopic = normalizeTopic(eventTopic);
  const normalizedAddressTopics = indexedAddresses.map((address) =>
    getAddressTopic(address),
  );

  const eventLog = parseReceiptLogs(receipt).find((log) => {
    const firstTopic = log["topics"][0];
    if (firstTopic === undefined) {
      return false;
    }
    if (normalizeTopic(firstTopic) !== normalizedEventTopic) {
      return false;
    }

    for (const [index, expectedAddressTopic] of normalizedAddressTopics.entries()) {
      const indexedTopic = log["topics"][index + 1];
      if (indexedTopic === undefined) {
        return false;
      }
      if (normalizeTopic(indexedTopic) !== expectedAddressTopic) {
        return false;
      }
    }

    return true;
  });

  if (eventLog === undefined) {
    throw new Error(
      `Expected event ${eventTopic} for indexed addresses ${indexedAddresses.join(", ")}`,
    );
  }

  return eventLog;
}

function assertTransferEvent(
  receipt: unknown,
  from: string,
  to: string,
  placeholder: bigint,
): void {
  const transferLog = findRequiredEventLog(receipt, TRANSFER_EVENT_TOPIC, [from, to]);
  assert.equal(decodeUint256FromLog(transferLog), placeholder);
}

function assertApprovalEvent(
  receipt: unknown,
  owner: string,
  spender: string,
  placeholder: bigint,
): void {
  const approvalLog = findRequiredEventLog(receipt, APPROVAL_EVENT_TOPIC, [
    owner,
    spender,
  ]);
  assert.equal(decodeUint256FromLog(approvalLog), placeholder);
}

function assertMintEvent(
  receipt: unknown,
  to: string,
  amount: bigint,
): void {
  const mintLog = findRequiredEventLog(receipt, MINT_EVENT_TOPIC, [to]);
  assert.equal(decodeUint64FromLog(mintLog), amount);
}

async function waitForRequiredTransactionReceipt(
  transactionPromise: Promise<WaitableTransaction>,
): Promise<unknown> {
  const transaction = await transactionPromise;
  return transaction.wait();
}

async function assertRejectionContainsAny(
  transactionPromise: Promise<WaitableTransaction>,
  expectedMessageIncludes: readonly string[],
): Promise<void> {
  await assert.rejects(
    async () => {
      await waitForWaitableTransaction(transactionPromise);
    },
    (error: unknown) => {
      if (error instanceof Error === false) {
        return false;
      }

      return expectedMessageIncludes.some((expectedSubstring) =>
        error.message.includes(expectedSubstring),
      );
    },
  );
}

async function assertUnauthorizedUserDecrypt(
  networkConnection: Awaited<ReturnType<HardhatRuntimeEnvironment["network"]["connect"]>>,
  unauthorizedUser: E2EFixtureSigner,
  encryptedHandle: string,
  confidentialERC20Address: string,
): Promise<void> {
  await assert.rejects(
    MockFhevmInstance.verifyUserACLPermissions(
      networkConnection["ethers"]["provider"],
      LOCAL_ACL_ADDRESS,
      [
        {
          handle: encryptedHandle,
          contractAddress: confidentialERC20Address,
        },
      ],
      unauthorizedUser.address,
    ),
    (error: unknown) => {
      if (error instanceof Error === false) {
        return false;
      }

      const expectedMessage =
        `User ${unauthorizedUser.address} is not authorized to user decrypt handle ${encryptedHandle}!`;

      return error.message.includes(expectedMessage);
    },
  );
}

describe("e2e ConfidentialERC20", () => {
  it("validates post-deployment token metadata and initialization", async () => {
    await withConfidentialERC20Fixture(
      async ({ hardhatRuntimeEnvironment, confidentialERC20, confidentialERC20Address }) => {
        assert.equal(await confidentialERC20.totalSupply(), 0n);
        assert.equal(await confidentialERC20.name(), TOKEN_NAME);
        assert.equal(await confidentialERC20.symbol(), TOKEN_SYMBOL);
        assert.equal(await confidentialERC20.decimals(), 6n);

        await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
          confidentialERC20Address,
          "TestConfidentialERC20Mintable",
        );
      },
    );
  });

  it("mints encrypted balances and updates total supply", async () => {
    await withConfidentialERC20Fixture(
      async ({ hardhatRuntimeEnvironment, signers, confidentialERC20, confidentialERC20Address }) => {
        const mintAmount = 1000n;
        const mintReceipt = await waitForRequiredTransactionReceipt(
          confidentialERC20.mint(signers["alice"].address, mintAmount),
        );
        assertTransferEvent(
          mintReceipt,
          NULL_ADDRESS,
          signers["alice"].address,
          ERC20_EVENT_PLACEHOLDER,
        );
        assertMintEvent(mintReceipt, signers["alice"].address, mintAmount);

        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["alice"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          mintAmount,
        );
        assert.equal(await confidentialERC20.totalSupply(), mintAmount);
      },
    );
  });

  it("transfers encrypted amounts between users", async () => {
    await withConfidentialERC20Fixture(
      async ({ hardhatRuntimeEnvironment, signers, confidentialERC20, confidentialERC20Address }) => {
        const mintAmount = 10_000n;
        const transferAmount = 1337n;

        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, mintAmount),
        );

        const encryptedTransferAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["alice"].address,
          transferAmount,
        );

        const transferReceipt = await waitForRequiredTransactionReceipt(
          confidentialERC20["transfer(address,bytes32,bytes)"](
            signers["bob"].address,
            encryptedTransferAmount["handle"],
            encryptedTransferAmount["inputProof"],
          ),
        );
        assertTransferEvent(
          transferReceipt,
          signers["alice"].address,
          signers["bob"].address,
          ERC20_EVENT_PLACEHOLDER,
        );

        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["alice"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          mintAmount - transferAmount,
        );
        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["bob"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          transferAmount,
        );
      },
    );
  });

  it("leaves balances unchanged when transfer amount exceeds sender balance", async () => {
    await withConfidentialERC20Fixture(
      async ({ hardhatRuntimeEnvironment, signers, confidentialERC20, confidentialERC20Address }) => {
        const mintAmount = 1000n;
        const transferAmount = 1337n;

        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, mintAmount),
        );

        const encryptedTransferAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["alice"].address,
          transferAmount,
        );

        await waitForWaitableTransaction(
          confidentialERC20["transfer(address,bytes32,bytes)"](
            signers["bob"].address,
            encryptedTransferAmount["handle"],
            encryptedTransferAmount["inputProof"],
          ),
        );

        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["alice"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          mintAmount,
        );
        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["bob"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          0n,
        );
      },
    );
  });

  it("allows transferFrom only when allowance is sufficient", async () => {
    await withConfidentialERC20Fixture(
      async ({
        hardhatRuntimeEnvironment,
        networkConnection,
        signers,
        confidentialERC20,
        confidentialERC20Address,
      }) => {
        const mintAmount = 10_000n;
        const transferAmount = 1337n;

        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, mintAmount),
        );

        const encryptedAllowanceAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["alice"].address,
          transferAmount,
        );

        const approveReceipt = await waitForRequiredTransactionReceipt(
          confidentialERC20["approve(address,bytes32,bytes)"](
            signers["bob"].address,
            encryptedAllowanceAmount["handle"],
            encryptedAllowanceAmount["inputProof"],
          ),
        );
        assertApprovalEvent(
          approveReceipt,
          signers["alice"].address,
          signers["bob"].address,
          ERC20_EVENT_PLACEHOLDER,
        );

        assert.equal(
          await userDecryptAllowance(
            hardhatRuntimeEnvironment,
            signers["alice"],
            signers["bob"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          transferAmount,
        );

        const encryptedTransferAmountAboveAllowance = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["bob"].address,
          transferAmount + 1n,
        );

        const bobConfidentialERC20 = await getConfidentialERC20AsSigner(
          networkConnection,
          signers["bob"],
          confidentialERC20Address,
        );

        await waitForWaitableTransaction(
          bobConfidentialERC20["transferFrom(address,address,bytes32,bytes)"](
            signers["alice"].address,
            signers["bob"].address,
            encryptedTransferAmountAboveAllowance["handle"],
            encryptedTransferAmountAboveAllowance["inputProof"],
          ),
        );

        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["alice"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          mintAmount,
        );
        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["bob"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          0n,
        );

        const encryptedTransferAmountWithinAllowance = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["bob"].address,
          transferAmount,
        );

        const transferFromReceipt = await waitForRequiredTransactionReceipt(
          bobConfidentialERC20["transferFrom(address,address,bytes32,bytes)"](
            signers["alice"].address,
            signers["bob"].address,
            encryptedTransferAmountWithinAllowance["handle"],
            encryptedTransferAmountWithinAllowance["inputProof"],
          ),
        );
        assertTransferEvent(
          transferFromReceipt,
          signers["alice"].address,
          signers["bob"].address,
          ERC20_EVENT_PLACEHOLDER,
        );

        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["alice"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          mintAmount - transferAmount,
        );
        assert.equal(
          await userDecryptBalance(
            hardhatRuntimeEnvironment,
            signers["bob"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          transferAmount,
        );
        assert.equal(
          await userDecryptAllowance(
            hardhatRuntimeEnvironment,
            signers["alice"],
            signers["bob"],
            confidentialERC20,
            confidentialERC20Address,
          ),
          0n,
        );
      },
    );
  });

  it("rejects unauthorized allowance user decrypt", async () => {
    await withConfidentialERC20Fixture(
      async ({
        hardhatRuntimeEnvironment,
        networkConnection,
        signers,
        confidentialERC20,
        confidentialERC20Address,
      }) => {
        const amount = 10_000n;
        const encryptedAllowanceAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["alice"].address,
          amount,
        );

        await waitForWaitableTransaction(
          confidentialERC20["approve(address,bytes32,bytes)"](
            signers["bob"].address,
            encryptedAllowanceAmount["handle"],
            encryptedAllowanceAmount["inputProof"],
          ),
        );

        const allowanceHandle = await confidentialERC20.allowance(
          signers["alice"].address,
          signers["bob"].address,
        );

        await assertUnauthorizedUserDecrypt(
          networkConnection,
          signers["carol"],
          allowanceHandle,
          confidentialERC20Address,
        );
      },
    );
  });

  it("rejects unauthorized balance user decrypt", async () => {
    await withConfidentialERC20Fixture(
      async ({
        networkConnection,
        signers,
        confidentialERC20,
        confidentialERC20Address,
      }) => {
        const amount = 10_000n;

        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, amount),
        );

        const balanceHandle = await confidentialERC20.balanceOf(
          signers["alice"].address,
        );

        await assertUnauthorizedUserDecrypt(
          networkConnection,
          signers["bob"],
          balanceHandle,
          confidentialERC20Address,
        );
      },
    );
  });

  it("reverts transfer when receiver is the null address", async () => {
    await withConfidentialERC20Fixture(
      async ({ hardhatRuntimeEnvironment, signers, confidentialERC20, confidentialERC20Address }) => {
        const mintAmount = 100_000n;
        const transferAmount = 50_000n;

        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, mintAmount),
        );

        const encryptedTransferAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["alice"].address,
          transferAmount,
        );

        await assertRejectionContainsAny(
          confidentialERC20["transfer(address,bytes32,bytes)"](
            NULL_ADDRESS,
            encryptedTransferAmount["handle"],
            encryptedTransferAmount["inputProof"],
          ),
          ["ERC20InvalidReceiver"],
        );
      },
    );
  });

  it("reverts transfer handle reuse by unauthorized sender", async () => {
    await withConfidentialERC20Fixture(
      async ({
        hardhatRuntimeEnvironment,
        networkConnection,
        signers,
        confidentialERC20,
        confidentialERC20Address,
      }) => {
        const mintAmount = 100_000n;
        const transferAmount = 50_000n;

        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, mintAmount),
        );

        const encryptedTransferAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["alice"].address,
          transferAmount,
        );

        await waitForWaitableTransaction(
          confidentialERC20["transfer(address,bytes32,bytes)"](
            signers["carol"].address,
            encryptedTransferAmount["handle"],
            encryptedTransferAmount["inputProof"],
          ),
        );

        const balanceHandle = await confidentialERC20.balanceOf(signers["alice"].address);
        const bobConfidentialERC20 = await getConfidentialERC20AsSigner(
          networkConnection,
          signers["bob"],
          confidentialERC20Address,
        );

        await assertRejectionContainsAny(
          bobConfidentialERC20["transfer(address,bytes32)"](
            signers["carol"].address,
            balanceHandle,
          ),
          ["FHESenderNotAllowed", "unrecognized custom error"],
        );
      },
    );
  });

  it("reverts transferFrom handle reuse by unauthorized sender", async () => {
    await withConfidentialERC20Fixture(
      async ({
        hardhatRuntimeEnvironment,
        networkConnection,
        signers,
        confidentialERC20,
        confidentialERC20Address,
      }) => {
        const mintAmount = 100_000n;
        const transferAmount = 50_000n;

        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, mintAmount),
        );

        const encryptedAllowanceAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["alice"].address,
          mintAmount,
        );

        await waitForWaitableTransaction(
          confidentialERC20["approve(address,bytes32,bytes)"](
            signers["carol"].address,
            encryptedAllowanceAmount["handle"],
            encryptedAllowanceAmount["inputProof"],
          ),
        );

        const encryptedTransferAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["carol"].address,
          transferAmount,
        );

        const carolConfidentialERC20 = await getConfidentialERC20AsSigner(
          networkConnection,
          signers["carol"],
          confidentialERC20Address,
        );

        await waitForWaitableTransaction(
          carolConfidentialERC20["transferFrom(address,address,bytes32,bytes)"](
            signers["alice"].address,
            signers["carol"].address,
            encryptedTransferAmount["handle"],
            encryptedTransferAmount["inputProof"],
          ),
        );

        const allowanceHandle = await confidentialERC20.allowance(
          signers["alice"].address,
          signers["carol"].address,
        );

        const bobConfidentialERC20 = await getConfidentialERC20AsSigner(
          networkConnection,
          signers["bob"],
          confidentialERC20Address,
        );

        await assertRejectionContainsAny(
          bobConfidentialERC20["transferFrom(address,address,bytes32)"](
            signers["alice"].address,
            signers["bob"].address,
            allowanceHandle,
          ),
          ["FHESenderNotAllowed", "unrecognized custom error"],
        );
      },
    );
  });

  it("reverts approve handle reuse by unauthorized sender", async () => {
    await withConfidentialERC20Fixture(
      async ({
        hardhatRuntimeEnvironment,
        networkConnection,
        signers,
        confidentialERC20,
        confidentialERC20Address,
      }) => {
        const amount = 100_000n;
        const encryptedAllowanceAmount = await createEncryptedUint64Input(
          hardhatRuntimeEnvironment,
          confidentialERC20Address,
          signers["alice"].address,
          amount,
        );

        await waitForWaitableTransaction(
          confidentialERC20["approve(address,bytes32,bytes)"](
            signers["carol"].address,
            encryptedAllowanceAmount["handle"],
            encryptedAllowanceAmount["inputProof"],
          ),
        );

        const allowanceHandle = await confidentialERC20.allowance(
          signers["alice"].address,
          signers["carol"].address,
        );

        const bobConfidentialERC20 = await getConfidentialERC20AsSigner(
          networkConnection,
          signers["bob"],
          confidentialERC20Address,
        );

        await assertRejectionContainsAny(
          bobConfidentialERC20["approve(address,bytes32)"](
            signers["carol"].address,
            allowanceHandle,
          ),
          ["FHESenderNotAllowed", "unrecognized custom error"],
        );
      },
    );
  });

  it("allows mint only for owner", async () => {
    await withConfidentialERC20Fixture(
      async ({ networkConnection, signers, confidentialERC20Address }) => {
        const bobConfidentialERC20 = await getConfidentialERC20AsSigner(
          networkConnection,
          signers["bob"],
          confidentialERC20Address,
        );

        await assertRejectionContainsAny(
          bobConfidentialERC20.mint(signers["bob"].address, 1n),
          ["OwnableUnauthorizedAccount"],
        );
      },
    );
  });
});
