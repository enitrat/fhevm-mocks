import type { TaskDefinition } from "hardhat/types/tasks";

import { emptyTask, task } from "hardhat/config";
import { ArgumentType } from "hardhat/types/arguments";

import {
  SCOPE_FHEVM,
  SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY,
  SCOPE_FHEVM_TASK_INSTALL_SOLIDITY,
  SCOPE_FHEVM_TASK_PUBLIC_DECRYPT,
  SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG,
  SCOPE_FHEVM_TASK_SETUP,
  SCOPE_FHEVM_TASK_USER_DECRYPT,
} from "../../task-names.js";

export const fhevmTasks: TaskDefinition[] = [
  emptyTask(SCOPE_FHEVM, "Fhevm related commands").build(),
  task([SCOPE_FHEVM, SCOPE_FHEVM_TASK_SETUP], "Initialize fhevm CLI helpers")
    .setAction(() => import("./actions/setup.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_INSTALL_SOLIDITY],
    "Install required fhevm solidity files for the selected network",
  )
    .addFlag({
      name: "ignoreCache",
      description: "Force recomputing generated solidity artifacts",
    })
    .setAction(() => import("./actions/install-solidity.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_USER_DECRYPT],
    "Perform a user-scoped decryption of a bytes32 handle",
  )
    .addOption({
      name: "type",
      description: "FHE type name (e.g. ebool, euint8, euint16)",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .addOption({
      name: "handle",
      description: "Encrypted handle bytes32",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .addOption({
      name: "user",
      description: "Signer index used for decryption",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .addOption({
      name: "contract",
      description: "Contract address that owns the encrypted handle",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .setAction(() => import("./actions/user-decrypt.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_PUBLIC_DECRYPT],
    "Perform a public decryption of a bytes32 handle",
  )
    .addOption({
      name: "type",
      description: "FHE type name (e.g. ebool, euint8, euint16)",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .addOption({
      name: "handle",
      description: "Encrypted handle bytes32",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .setAction(() => import("./actions/public-decrypt.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY],
    "Check whether a contract has a valid fhevm coprocessor configuration",
  )
    .addOption({
      name: "address",
      description: "Contract address to inspect",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .setAction(() => import("./actions/check-fhevm-compatibility.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG],
    "Resolve fhevm config details from ACL and KMS addresses",
  )
    .addOption({
      name: "acl",
      description: "ACL contract address",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .addOption({
      name: "kms",
      description: "KMS verifier contract address",
      type: ArgumentType.STRING_WITHOUT_DEFAULT,
      defaultValue: undefined,
    })
    .setAction(() => import("./actions/resolve-fhevm-config.js"))
    .build(),
];
