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
    assert.equal(
      constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig.ACLAddress,
      "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D",
    );
    assert.equal(
      constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig.CoprocessorAddress,
      "0xe3a9105a3a932253A70F126eb1E3b589C643dD24",
    );
    assert.equal(
      constants.MOCK_INFRASTRUCTURE.LOCAL_CHAIN_ID,
      31337,
    );
    assert.equal(
      constants.MOCK_INFRASTRUCTURE.GATEWAY_CHAIN_ID,
      10901,
    );
    assert.equal(
      constants.MOCK_INFRASTRUCTURE.INPUT_VERIFICATION_ADDRESS,
      "0x812b06e1CDCE800494b79fFE4f925A504a9A9810",
    );
    assert.equal(
      constants.MOCK_INFRASTRUCTURE.INPUT_VERIFIER_THRESHOLD,
      1,
    );
  });

  it("freezes exported constants objects", () => {
    assert.equal(Object.isFrozen(constants), true);
    assert.equal(Object.isFrozen(constants.FHEVM_SOLIDITY_PACKAGE), true);
    assert.equal(Object.isFrozen(constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig), true);
    assert.equal(Object.isFrozen(constants.MOCK_INFRASTRUCTURE), true);
  });
});
