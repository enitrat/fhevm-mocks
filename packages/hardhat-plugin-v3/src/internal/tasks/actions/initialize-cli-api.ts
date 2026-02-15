import type { NewTaskActionFunction } from "hardhat/types/tasks";
import { withNetworkConnection } from "./network-connection.js";

const initializeCliApiTaskAction: NewTaskActionFunction = async (
  _taskArgs,
  hre,
) => {
  await withNetworkConnection(hre, async (networkConnection) => {
    await networkConnection["fhevm"].initializeCLIApi();
  });
};

export default initializeCliApiTaskAction;
