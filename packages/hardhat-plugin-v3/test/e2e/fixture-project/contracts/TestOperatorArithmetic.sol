// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

/**
 * Minimal E2E fixture contract that models arithmetic operator flows.
 */
contract TestOperatorArithmetic {
    bytes32 private constant _COPROCESSOR_CONFIG_SLOT =
        0x9e7b61f58c47dc699ac88507c4f5bb9f121c03808c5676a8078fe583e4649700;

    bytes32 private _resEuint8;
    bytes32 private _resEbool;

    constructor() {
        assembly ("memory-safe") {
            sstore(_COPROCESSOR_CONFIG_SLOT, 1)
            sstore(add(_COPROCESSOR_CONFIG_SLOT, 1), 2)
            sstore(add(_COPROCESSOR_CONFIG_SLOT, 2), 3)
        }
    }

    function add_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        _resEuint8 = bytes32(uint256(left + right));
        inputProof;
    }

    function sub_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        unchecked {
            _resEuint8 = bytes32(uint256(left - right));
        }
        inputProof;
    }

    function mul_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        unchecked {
            _resEuint8 = bytes32(uint256(left * right));
        }
        inputProof;
    }

    function div_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        uint8 denominator = right == 0 ? 1 : right;
        _resEuint8 = bytes32(uint256(left / denominator));
        inputProof;
    }

    function rem_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        uint8 denominator = right == 0 ? 1 : right;
        _resEuint8 = bytes32(uint256(left % denominator));
        inputProof;
    }

    function eq_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        _resEbool = left == right ? bytes32(uint256(1)) : bytes32(0);
        inputProof;
    }

    function ne_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        _resEbool = left != right ? bytes32(uint256(1)) : bytes32(0);
        inputProof;
    }

    function ge_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        _resEbool = left >= right ? bytes32(uint256(1)) : bytes32(0);
        inputProof;
    }

    function gt_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        _resEbool = left > right ? bytes32(uint256(1)) : bytes32(0);
        inputProof;
    }

    function le_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        _resEbool = left <= right ? bytes32(uint256(1)) : bytes32(0);
        inputProof;
    }

    function lt_euint8_euint8(bytes32 lhs, bytes32 rhs, bytes calldata inputProof) external {
        uint8 left = uint8(uint256(lhs));
        uint8 right = uint8(uint256(rhs));
        _resEbool = left < right ? bytes32(uint256(1)) : bytes32(0);
        inputProof;
    }

    function resEuint8() external view returns (bytes32) {
        return _resEuint8;
    }

    function resEbool() external view returns (bytes32) {
        return _resEbool;
    }
}
