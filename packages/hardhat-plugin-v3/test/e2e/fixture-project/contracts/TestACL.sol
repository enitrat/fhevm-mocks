// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

import { FHE, euint32, externalEuint32, FheType } from "@fhevm/solidity/lib/FHE.sol";
import { CoprocessorConfig, IACL, IFHEVMExecutor } from "@fhevm/solidity/lib/Impl.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract TestACL is ZamaEthereumConfig {
    euint32 private _count;

    /// keccak256(abi.encode(uint256(keccak256("confidential.storage.config")) - 1)) & ~bytes32(uint256(0xff))
    bytes32 private constant COPROCESSOR_CONFIG_LOCATION =
        0x9e7b61f58c47dc699ac88507c4f5bb9f121c03808c5676a8078fe583e4649700;

    function getCount() external view returns (euint32) {
        return _count;
    }

    function increment1(externalEuint32 inputEuint32, bytes calldata inputProof) external {
        euint32 encryptedEuint32 = FHE.fromExternal(inputEuint32, inputProof);
        _count = FHE.add(_count, encryptedEuint32);
        FHE.allowThis(_count);
        FHE.allow(_count, msg.sender);
    }

    function increment2(address userAddress, externalEuint32 inputEuint32, bytes calldata inputProof) external {
        euint32 encryptedEuint32 = _fromExternalFor(userAddress, inputEuint32, inputProof);
        _count = FHE.add(_count, encryptedEuint32);
        FHE.allowThis(_count);
        FHE.allow(_count, msg.sender);
        FHE.allow(_count, userAddress);
    }

    function _coprocessorConfig() private pure returns (CoprocessorConfig storage config) {
        assembly {
            config.slot := COPROCESSOR_CONFIG_LOCATION
        }
    }

    function _verifyFor(
        address callerAddress,
        bytes32 inputHandle,
        bytes memory inputProof,
        FheType toType
    ) private returns (bytes32 result) {
        CoprocessorConfig storage config = _coprocessorConfig();
        result = IFHEVMExecutor(config.CoprocessorAddress).verifyInput(
            inputHandle,
            callerAddress,
            inputProof,
            toType
        );
        IACL(config.ACLAddress).allowTransient(result, msg.sender);
    }

    function _fromExternalFor(
        address callerAddress,
        externalEuint32 inputEuint32,
        bytes memory inputProof
    ) private returns (euint32) {
        return euint32.wrap(
            _verifyFor(
                callerAddress,
                externalEuint32.unwrap(inputEuint32),
                inputProof,
                FheType.Uint32
            )
        );
    }
}
