import { FhevmType } from "@fhevm/mock-utils";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import type { E2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import type { WaitableTransaction } from "./scenario-helpers.ts";

/**
 * Signer type used by E2E fixture tests.
 */
export type E2EFixtureSigner = Awaited<
  ReturnType<E2EFixtureNetworkConnection["ethers"]["getSigners"]>
>[number];

/**
 * Minimal contract interface needed by ConfidentialERC20 E2E scenarios.
 */
export type TestConfidentialERC20MintableContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  totalSupply(): Promise<bigint>;
  name(): Promise<string>;
  symbol(): Promise<string>;
  decimals(): Promise<bigint>;
  mint(to: string, amount: bigint): Promise<WaitableTransaction>;
  allowance(owner: string, spender: string): Promise<string>;
  balanceOf(account: string): Promise<string>;
  ["approve(address,bytes32,bytes)"](
    spender: string,
    encryptedAmount: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
  ["approve(address,bytes32)"](
    spender: string,
    encryptedAmount: string,
  ): Promise<WaitableTransaction>;
  ["transfer(address,bytes32,bytes)"](
    to: string,
    encryptedAmount: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
  ["transfer(address,bytes32)"](
    to: string,
    encryptedAmount: string,
  ): Promise<WaitableTransaction>;
  ["transferFrom(address,address,bytes32,bytes)"](
    from: string,
    to: string,
    encryptedAmount: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
  ["transferFrom(address,address,bytes32)"](
    from: string,
    to: string,
    encryptedAmount: string,
  ): Promise<WaitableTransaction>;
};

type ConfidentialERC20Readable = {
  allowance(owner: string, spender: string): Promise<string>;
  balanceOf(account: string): Promise<string>;
};

type TestConfidentialERC20MintableFactory = {
  deploy(
    name: string,
    symbol: string,
    ownerAddress: string,
  ): Promise<TestConfidentialERC20MintableContract>;
  attach(target: string): TestConfidentialERC20MintableContract;
};

async function getConfidentialERC20Factory(
  networkConnection: E2EFixtureNetworkConnection,
  account: E2EFixtureSigner,
): Promise<TestConfidentialERC20MintableFactory> {
  return networkConnection["ethers"].getContractFactory<
    [string, string, string],
    TestConfidentialERC20MintableContract
  >("TestConfidentialERC20Mintable", account);
}

/**
 * Deploys the ConfidentialERC20 fixture contract and verifies FHEVM
 * coprocessor initialization metadata.
 */
export async function deployConfidentialERC20Fixture(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  networkConnection: E2EFixtureNetworkConnection,
  account: E2EFixtureSigner,
  name: string,
  symbol: string,
  ownerAddress: string,
): Promise<{
  readonly contract: TestConfidentialERC20MintableContract;
  readonly contractAddress: string;
}> {
  const contractFactory = await getConfidentialERC20Factory(
    networkConnection,
    account,
  );
  const contract = await contractFactory.deploy(name, symbol, ownerAddress);
  await contract.waitForDeployment();

  const contractAddress = await contract.getAddress();
  await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
    contractAddress,
    "TestConfidentialERC20Mintable",
  );

  return {
    contract,
    contractAddress,
  };
}

/**
 * Attaches the ConfidentialERC20 fixture interface to an existing deployment.
 */
export async function attachConfidentialERC20Fixture(
  networkConnection: E2EFixtureNetworkConnection,
  account: E2EFixtureSigner,
  tokenAddress: string,
): Promise<TestConfidentialERC20MintableContract> {
  const contractFactory = await getConfidentialERC20Factory(
    networkConnection,
    account,
  );

  return contractFactory.attach(tokenAddress);
}

async function userDecryptEuint64Handle(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  account: E2EFixtureSigner,
  tokenAddress: string,
  encryptedHandle: string,
): Promise<bigint> {
  return hardhatRuntimeEnvironment["fhevm"].userDecryptEuint(
    FhevmType.euint64,
    encryptedHandle,
    tokenAddress,
    account,
  );
}

/**
 * Decrypts the allowance from `account` to `spender` as an `euint64`.
 */
export async function userDecryptAllowance(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  account: E2EFixtureSigner,
  spender: E2EFixtureSigner,
  token: ConfidentialERC20Readable,
  tokenAddress: string,
): Promise<bigint> {
  const allowanceHandle = await token.allowance(account.address, spender.address);
  return userDecryptEuint64Handle(
    hardhatRuntimeEnvironment,
    account,
    tokenAddress,
    allowanceHandle,
  );
}

/**
 * Decrypts the `account` balance as an `euint64`.
 */
export async function userDecryptBalance(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  account: E2EFixtureSigner,
  token: ConfidentialERC20Readable,
  tokenAddress: string,
): Promise<bigint> {
  const balanceHandle = await token.balanceOf(account.address);
  return userDecryptEuint64Handle(
    hardhatRuntimeEnvironment,
    account,
    tokenAddress,
    balanceHandle,
  );
}
