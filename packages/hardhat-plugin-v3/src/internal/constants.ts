const constants = {
  FHEVM_HANDLE_VERSION: 0,
  FHEVM_SOLIDITY_PACKAGE: {
    name: "@fhevm/solidity",
    configFile: "config/ZamaConfig.sol",
    configContractName: "EthereumConfig",
  },
} as const;

Object.freeze(constants);
Object.freeze(constants.FHEVM_SOLIDITY_PACKAGE);

export default constants;
