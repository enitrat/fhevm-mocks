import type { NewTaskActionFunction } from "hardhat/types/tasks";

const initializeCliApiTaskAction: NewTaskActionFunction = async (
  _taskArgs,
  hre,
) => {
  await hre.fhevm.initializeCLIApi();
};

export default initializeCliApiTaskAction;
