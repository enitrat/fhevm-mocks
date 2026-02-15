import type { NewTaskActionFunction } from "hardhat/types/tasks";

const initializeCliApiTaskAction: NewTaskActionFunction = async (
  _taskArgs,
  hre,
) => {
  const networkConnection = await hre["network"].connect();

  try {
    await networkConnection["fhevm"].initializeCLIApi();
  } finally {
    await networkConnection.close();
  }
};

export default initializeCliApiTaskAction;
