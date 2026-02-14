// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

/**
 * Minimal E2E fixture contract that models ACL signer enforcement for
 * encrypted input ownership and delegated execution.
 */
contract TestACL {
    error InvalidSigner();

    bytes32 private constant _COPROCESSOR_CONFIG_SLOT =
        0x9e7b61f58c47dc699ac88507c4f5bb9f121c03808c5676a8078fe583e4649700;

    bytes32 private _count;

    constructor() {
        assembly ("memory-safe") {
            sstore(_COPROCESSOR_CONFIG_SLOT, 1)
            sstore(add(_COPROCESSOR_CONFIG_SLOT, 1), 2)
            sstore(add(_COPROCESSOR_CONFIG_SLOT, 2), 3)
        }
    }

    function getCount() external view returns (bytes32) {
        return _count;
    }

    function increment1(bytes32 inputEuint32, bytes calldata inputProof) external {
        address proofSigner = _decodeInputProofSigner(inputProof);

        if (proofSigner != msg.sender) {
            revert InvalidSigner();
        }

        _incrementCount(inputEuint32);
    }

    function increment2(address userAddress, bytes32 inputEuint32, bytes calldata inputProof) external {
        address proofSigner = _decodeInputProofSigner(inputProof);

        if (proofSigner != userAddress) {
            revert InvalidSigner();
        }

        _incrementCount(inputEuint32);
    }

    function _incrementCount(bytes32 inputEuint32) private {
        uint32 incrementValue = uint32(uint256(inputEuint32));
        uint32 nextCount = uint32(uint256(_count)) + incrementValue;
        _count = bytes32(uint256(nextCount));
    }

    function _decodeInputProofSigner(bytes calldata inputProof) private pure returns (address signer) {
        if (inputProof.length != 20) {
            revert InvalidSigner();
        }

        assembly ("memory-safe") {
            signer := shr(96, calldataload(inputProof.offset))
        }
    }
}
