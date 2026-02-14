import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { HardhatFhevmError } from "../../../error.js";

type CheckFhevmCompatibilityTaskArgs = {
  readonly address: string | undefined;
};

const checkFhevmCompatibilityTaskAction: NewTaskActionFunction<
  CheckFhevmCompatibilityTaskArgs
> = async (checkFhevmCompatibilityTaskArgs, hre) => {
  const contractAddress = checkFhevmCompatibilityTaskArgs["address"];
  if (contractAddress === undefined) {
    throw new HardhatFhevmError("Missing required option '--address'.");
  }

  const coprocessorConfig = await hre.fhevm.getCoprocessorConfig(contractAddress);

  console.log(JSON.stringify(coprocessorConfig, null, 2));
};

export default checkFhevmCompatibilityTaskAction;
