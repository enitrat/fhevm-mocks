import type { NewTaskActionFunction } from "hardhat/types/tasks";

import initializeCliApiTaskAction from "./initialize-cli-api.js";

const setupTaskAction: NewTaskActionFunction = initializeCliApiTaskAction;

export default setupTaskAction;
