import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ArgumentType } from "hardhat/types/arguments";
import {
  TaskDefinitionType,
  type NewTaskDefinition,
  type TaskDefinition,
} from "hardhat/types/tasks";

import {
  SCOPE_FHEVM,
  SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY,
  SCOPE_FHEVM_TASK_INSTALL_SOLIDITY,
  SCOPE_FHEVM_TASK_PUBLIC_DECRYPT,
  SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG,
  SCOPE_FHEVM_TASK_SETUP,
  SCOPE_FHEVM_TASK_USER_DECRYPT,
} from "../../../src/task-names.ts";
import { fhevmTasks } from "../../../src/internal/tasks/index.ts";

describe("fhevm task definitions", () => {
  it("registers the expected fhevm task ids", () => {
    const taskIds = fhevmTasks.map((taskDefinition) => taskDefinition.id.join(" "));

    assert.deepEqual(taskIds, [
      SCOPE_FHEVM,
      `${SCOPE_FHEVM} ${SCOPE_FHEVM_TASK_SETUP}`,
      `${SCOPE_FHEVM} ${SCOPE_FHEVM_TASK_INSTALL_SOLIDITY}`,
      `${SCOPE_FHEVM} ${SCOPE_FHEVM_TASK_USER_DECRYPT}`,
      `${SCOPE_FHEVM} ${SCOPE_FHEVM_TASK_PUBLIC_DECRYPT}`,
      `${SCOPE_FHEVM} ${SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY}`,
      `${SCOPE_FHEVM} ${SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG}`,
    ]);
  });

  it("defines install-solidity with an ignoreCache flag", () => {
    const taskDefinition = getNewTaskDefinition(
      fhevmTasks,
      [SCOPE_FHEVM, SCOPE_FHEVM_TASK_INSTALL_SOLIDITY],
    );
    const ignoreCacheOption = taskDefinition.options["ignoreCache"];

    assert.notEqual(ignoreCacheOption, undefined);
    if (ignoreCacheOption === undefined) {
      throw new Error("Expected ignoreCache option to be defined");
    }

    assert.equal(ignoreCacheOption["type"], ArgumentType.FLAG);
    assert.equal(ignoreCacheOption["defaultValue"], false);
  });

  it("defines user-decrypt required options", () => {
    const taskDefinition = getNewTaskDefinition(
      fhevmTasks,
      [SCOPE_FHEVM, SCOPE_FHEVM_TASK_USER_DECRYPT],
    );

    assertTaskOption(
      taskDefinition,
      "type",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
    assertTaskOption(
      taskDefinition,
      "handle",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
    assertTaskOption(
      taskDefinition,
      "user",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
    assertTaskOption(
      taskDefinition,
      "contract",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
  });

  it("defines public-decrypt required options", () => {
    const taskDefinition = getNewTaskDefinition(
      fhevmTasks,
      [SCOPE_FHEVM, SCOPE_FHEVM_TASK_PUBLIC_DECRYPT],
    );

    assertTaskOption(
      taskDefinition,
      "type",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
    assertTaskOption(
      taskDefinition,
      "handle",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
  });

  it("defines check-fhevm-compatibility address option", () => {
    const taskDefinition = getNewTaskDefinition(
      fhevmTasks,
      [SCOPE_FHEVM, SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY],
    );

    assertTaskOption(
      taskDefinition,
      "address",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
  });

  it("defines resolve-fhevm-config acl and kms options", () => {
    const taskDefinition = getNewTaskDefinition(
      fhevmTasks,
      [SCOPE_FHEVM, SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG],
    );

    assertTaskOption(
      taskDefinition,
      "acl",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
    assertTaskOption(
      taskDefinition,
      "kms",
      ArgumentType.STRING_WITHOUT_DEFAULT,
    );
  });
});

function getNewTaskDefinition(
  taskDefinitions: TaskDefinition[],
  id: readonly string[],
): NewTaskDefinition {
  const taskDefinition = taskDefinitions.find((candidate) =>
    isMatchingTaskId(candidate.id, id),
  );

  assert.notEqual(taskDefinition, undefined);
  if (taskDefinition === undefined) {
    throw new Error(`Missing task: ${id.join(" ")}`);
  }

  assert.equal(taskDefinition.type, TaskDefinitionType.NEW_TASK);
  if (taskDefinition.type !== TaskDefinitionType.NEW_TASK) {
    throw new Error(`Expected NEW_TASK for ${id.join(" ")}`);
  }

  return taskDefinition;
}

function isMatchingTaskId(
  leftId: readonly string[],
  rightId: readonly string[],
): boolean {
  if (leftId.length !== rightId.length) {
    return false;
  }

  for (let index = 0; index < leftId.length; index += 1) {
    const leftValue = leftId[index];
    const rightValue = rightId[index];
    if (leftValue === undefined || rightValue === undefined) {
      return false;
    }

    if (leftValue !== rightValue) {
      return false;
    }
  }

  return true;
}

function assertTaskOption(
  taskDefinition: NewTaskDefinition,
  optionName: string,
  expectedType: ArgumentType,
): void {
  const option = taskDefinition.options[optionName];
  assert.notEqual(option, undefined);
  if (option === undefined) {
    throw new Error(`Missing option '${optionName}'`);
  }

  assert.equal(option["type"], expectedType);
  assert.equal(option["defaultValue"], undefined);
}
