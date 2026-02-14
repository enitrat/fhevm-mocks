import assert from "node:assert/strict";
import { describe, it } from "node:test";

import constants from "../../src/internal/constants.ts";

describe("internal constants", () => {
  it("exports package metadata constants", () => {
    assert.equal(constants.HARDHAT_PLUGIN_NAME, "@fhevm/hardhat-plugin");
    assert.equal(constants.FHEVM_MOCK_UTILS_PACKAGE_NAME, "@fhevm/mock-utils");
    assert.equal(constants.DEVELOPMENT_NETWORK_CHAINID, 31337);
  });

  it("exports fhevm solidity package constants", () => {
    assert.equal(constants.FHEVM_SOLIDITY_PACKAGE.version, "0.10.0");
    assert.equal(constants.FHEVM_SOLIDITY_PACKAGE.name, "@fhevm/solidity");
    assert.equal(
      constants.FHEVM_SOLIDITY_PACKAGE.SepoliaConfig.KMSVerifierAddress,
      "0xbE0E383937d564D7FF0BC3b46c51f0bF8d5C311A",
    );
  });

  it("exports relayer sdk package constants", () => {
    assert.equal(constants.ZAMA_FHE_RELAYER_SDK_PACKAGE.version, "0.4.0");
    assert.equal(constants.ZAMA_FHE_RELAYER_SDK_PACKAGE.name, "@zama-fhe/relayer-sdk");
    assert.equal(
      constants.ZAMA_FHE_RELAYER_SDK_PACKAGE.sepolia.relayerUrl,
      "https://relayer.testnet.zama.org",
    );
    assert.equal(constants.ZAMA_FHE_RELAYER_SDK_PACKAGE.mainnet.chainId, 1);
  });

  it("freezes exported constants and nested package config objects", () => {
    assert.equal(Object.isFrozen(constants), true);
    assert.equal(Object.isFrozen(constants.FHEVM_SOLIDITY_PACKAGE), true);
    assert.equal(Object.isFrozen(constants.FHEVM_SOLIDITY_PACKAGE.EthereumConfig), true);
    assert.equal(Object.isFrozen(constants.FHEVM_SOLIDITY_PACKAGE.SepoliaConfig), true);
    assert.equal(Object.isFrozen(constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig), true);
    assert.equal(Object.isFrozen(constants.FHEVM_HOST_CONTRACTS_PACKAGE), true);
    assert.equal(Object.isFrozen(constants.ZAMA_FHE_RELAYER_SDK_PACKAGE), true);
    assert.equal(Object.isFrozen(constants.ZAMA_FHE_RELAYER_SDK_PACKAGE.sepolia), true);
    assert.equal(Object.isFrozen(constants.ZAMA_FHE_RELAYER_SDK_PACKAGE.mainnet), true);
  });
});
