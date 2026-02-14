// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

/**
 * Minimal E2E fixture contract that models a public-decrypt counter flow by
 * using bytes32 handles as opaque values from the plugin mock runtime.
 */
contract FHECounterPublicDecrypt {
    bytes32 private _count;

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
