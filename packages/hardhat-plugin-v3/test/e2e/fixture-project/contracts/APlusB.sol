// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

/**
 * Minimal E2E fixture contract that models an encrypted add flow by using
 * bytes32 handles as opaque values from the plugin mock runtime.
 */
contract APlusB {
    bytes32 private _a;
    bytes32 private _b;
    bytes32 private _aplusb;

    function setA(bytes32 inputA, bytes calldata inputProof) external {
        _a = inputA;
        inputProof;
    }

    function setB(bytes32 inputB, bytes calldata inputProof) external {
        _b = inputB;
        inputProof;
    }

    function computeAPlusB() external {
        uint8 a = uint8(uint256(_a));
        uint8 b = uint8(uint256(_b));
        uint8 sum = a + b;
        _aplusb = bytes32(uint256(sum));
    }

    function aplusb() external view returns (bytes32) {
        return _aplusb;
    }
}
