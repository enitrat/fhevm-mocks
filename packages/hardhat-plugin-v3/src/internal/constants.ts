const constants = {
  FHEVM_HANDLE_VERSION: 0,
  FHEVM_SOLIDITY_PACKAGE: {
    name: "@fhevm/solidity",
    configFile: "config/ZamaConfig.sol",
    configContractName: "EthereumConfig",
    LocalConfig: {
      ACLAddress: "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D",
      CoprocessorAddress: "0xe3a9105a3a932253A70F126eb1E3b589C643dD24",
      KMSVerifierAddress: "0x901F8942346f7AB3a01F6D7613119Bca447Bb030",
    },
  },
  MOCK_INFRASTRUCTURE: {
    LOCAL_CHAIN_ID: 31337,
    GATEWAY_CHAIN_ID: 10901,
    INPUT_VERIFICATION_ADDRESS: "0x812b06e1CDCE800494b79fFE4f925A504a9A9810",
    INPUT_VERIFIER_THRESHOLD: 1,
  },
} as const;

Object.freeze(constants);
Object.freeze(constants.FHEVM_SOLIDITY_PACKAGE);
Object.freeze(constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig);
Object.freeze(constants.MOCK_INFRASTRUCTURE);

export default constants;
