import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { requireTaskOption } from "./task-options.js";

type CheckFhevmCompatibilityTaskArgs = {
  readonly address: string | undefined;
};

const checkFhevmCompatibilityTaskAction: NewTaskActionFunction<
  CheckFhevmCompatibilityTaskArgs
> = async (checkFhevmCompatibilityTaskArgs, hre) => {
  const contractAddress = requireTaskOption(
    checkFhevmCompatibilityTaskArgs["address"],
    "address",
  );

  const coprocessorConfig = await hre.fhevm.getCoprocessorConfig(contractAddress);

  console.log(JSON.stringify(coprocessorConfig, null, 2));
};

export default checkFhevmCompatibilityTaskAction;
