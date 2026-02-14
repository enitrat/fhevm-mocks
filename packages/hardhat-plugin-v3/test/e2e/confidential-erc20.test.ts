import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { utils } from "@fhevm/mock-utils";
import { hexlify } from "ethers";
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
import { setupMockInfrastructure } from "./mock-fhevm-infrastructure.ts";
import { getRequiredArrayValue } from "./required-array-value.ts";
import {
  getRequiredSignerAtIndex,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

const TOKEN_NAME = "Naraggara";
const TOKEN_SYMBOL = "NARA";
const NULL_ADDRESS = "0x0000000000000000000000000000000000000000";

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

async function assertRejectionContains(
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
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  unauthorizedUser: E2EFixtureSigner,
  encryptedHandle: string,
  confidentialERC20Address: string,
): Promise<void> {
  const keyPair = hardhatRuntimeEnvironment["fhevm"].generateKeypair();
  const startTimestamp = utils.timestampNow();
  const durationDays = 365;
  const eip712 = hardhatRuntimeEnvironment["fhevm"].createEIP712(
    keyPair["publicKey"],
    [confidentialERC20Address],
    startTimestamp,
    durationDays,
  );

  assert.deepEqual(eip712, {
    publicKey: keyPair["publicKey"],
    contractAddresses: [confidentialERC20Address],
    startTimestamp,
    durationDays,
  });

  await assert.rejects(
    hardhatRuntimeEnvironment["fhevm"].userDecrypt(
      [
        {
          handle: encryptedHandle,
          contractAddress: confidentialERC20Address,
        },
      ],
      keyPair["privateKey"],
      keyPair["publicKey"],
      "0x",
      [confidentialERC20Address],
      unauthorizedUser.address,
      startTimestamp,
      durationDays,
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
        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, mintAmount),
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

        await waitForWaitableTransaction(
          confidentialERC20["approve(address,bytes32,bytes)"](
            signers["bob"].address,
            encryptedAllowanceAmount["handle"],
            encryptedAllowanceAmount["inputProof"],
          ),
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

        await waitForWaitableTransaction(
          bobConfidentialERC20["transferFrom(address,address,bytes32,bytes)"](
            signers["alice"].address,
            signers["bob"].address,
            encryptedTransferAmountWithinAllowance["handle"],
            encryptedTransferAmountWithinAllowance["inputProof"],
          ),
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

  it.skip("rejects unauthorized allowance user decrypt", async () => {
    await withConfidentialERC20Fixture(
      async ({
        hardhatRuntimeEnvironment,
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
          hardhatRuntimeEnvironment,
          signers["carol"],
          allowanceHandle,
          confidentialERC20Address,
        );
      },
    );
  });

  it.skip("rejects unauthorized balance user decrypt", async () => {
    await withConfidentialERC20Fixture(
      async ({ hardhatRuntimeEnvironment, signers, confidentialERC20, confidentialERC20Address }) => {
        const amount = 10_000n;

        await waitForWaitableTransaction(
          confidentialERC20.mint(signers["alice"].address, amount),
        );

        const balanceHandle = await confidentialERC20.balanceOf(
          signers["alice"].address,
        );

        await assertUnauthorizedUserDecrypt(
          hardhatRuntimeEnvironment,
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

        await assertRejectionContains(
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

        await assertRejectionContains(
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

        await assertRejectionContains(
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

  it("allows mint only for owner", async () => {
    await withConfidentialERC20Fixture(
      async ({ networkConnection, signers, confidentialERC20Address }) => {
        const bobConfidentialERC20 = await getConfidentialERC20AsSigner(
          networkConnection,
          signers["bob"],
          confidentialERC20Address,
        );

        await assertRejectionContains(
          bobConfidentialERC20.mint(signers["bob"].address, 1n),
          ["OwnableUnauthorizedAccount"],
        );
      },
    );
  });
});
