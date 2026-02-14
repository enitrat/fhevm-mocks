import type { NewTaskActionFunction } from "hardhat/types/tasks";

type InstallSolidityTaskArgs = {
  readonly ignoreCache: boolean;
};

const installSolidityTaskAction: NewTaskActionFunction<InstallSolidityTaskArgs> = async (
  _taskArgs,
  hre,
) => {
  await hre.fhevm.initializeCLIApi();
};

export default installSolidityTaskAction;
