import type { NewTaskActionFunction } from "hardhat/types/tasks";
import initializeCliApiTaskAction from "./initialize-cli-api.js";

type InstallSolidityTaskArgs = {
  readonly ignoreCache: boolean;
};

const installSolidityTaskAction: NewTaskActionFunction<InstallSolidityTaskArgs> =
  initializeCliApiTaskAction;

export default installSolidityTaskAction;
