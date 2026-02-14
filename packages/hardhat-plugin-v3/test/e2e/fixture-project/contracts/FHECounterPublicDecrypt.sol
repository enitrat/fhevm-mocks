// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

/**
 * Minimal E2E fixture contract that models a public-decrypt counter flow by
 * using bytes32 handles as opaque values from the plugin mock runtime.
 */
contract FHECounterPublicDecrypt {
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

    function increment(bytes32 inputEuint32, bytes calldata inputProof) external {
        uint32 incrementValue = uint32(uint256(inputEuint32));
        uint32 nextCount = uint32(uint256(_count)) + incrementValue;
        _count = bytes32(uint256(nextCount));
        inputProof;
    }
}
