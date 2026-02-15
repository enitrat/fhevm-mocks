import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import type { NetworkConnection } from "hardhat/types/network";

type WithNetworkConnectionCallback<Result> = (
  networkConnection: NetworkConnection,
) => Promise<Result>;

export async function withNetworkConnection<Result>(
  hre: HardhatRuntimeEnvironment,
  callback: WithNetworkConnectionCallback<Result>,
): Promise<Result> {
  const networkConnection = await hre["network"].connect();

  try {
    return await callback(networkConnection);
  } finally {
    await networkConnection.close();
  }
}
