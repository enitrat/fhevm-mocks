import type { NewTaskActionFunction } from "hardhat/types/tasks";
import initializeCliApiTaskAction from "./initialize-cli-api.js";

type InstallSolidityTaskArgs = {
  readonly ignoreCache: boolean;
};

const installSolidityTaskAction: NewTaskActionFunction<
  InstallSolidityTaskArgs
> = async ({ ignoreCache }, hre) => {
  // The v3 mock runtime doesn't persist solidity artifacts, so this v2-compatible
  // flag is intentionally accepted as a no-op.
  void ignoreCache;

  await initializeCliApiTaskAction({}, hre);
};

export default installSolidityTaskAction;
