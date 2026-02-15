import assert from "node:assert/strict";
import { describe, it } from "node:test";

import constants from "../../src/internal/constants.ts";

describe("internal constants", () => {
  it("exports fhevm solidity package constants", () => {
    assert.equal(constants.FHEVM_HANDLE_VERSION, 0);
    assert.equal(constants.FHEVM_SOLIDITY_PACKAGE.name, "@fhevm/solidity");
    assert.equal(
      constants.FHEVM_SOLIDITY_PACKAGE.configFile,
      "config/ZamaConfig.sol",
    );
    assert.equal(
      constants.FHEVM_SOLIDITY_PACKAGE.configContractName,
      "EthereumConfig",
    );
  });

  it("freezes exported constants objects", () => {
    assert.equal(Object.isFrozen(constants), true);
    assert.equal(Object.isFrozen(constants.FHEVM_SOLIDITY_PACKAGE), true);
  });
});
