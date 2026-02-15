// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, ebool, euint32, externalEbool, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract TestOperatorsEuint32 is ZamaEthereumConfig {
    ebool public resEbool;
    euint32 public resEuint32;

    function add_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        euint32 result = FHE.add(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function sub_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        euint32 result = FHE.sub(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function mul_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        euint32 result = FHE.mul(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function and_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        euint32 result = FHE.and(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function or_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        euint32 result = FHE.or(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function xor_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        euint32 result = FHE.xor(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function div_euint32_uint32(externalEuint32 a, uint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 result = FHE.div(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function rem_euint32_uint32(externalEuint32 a, uint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 result = FHE.rem(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function min_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        euint32 result = FHE.min(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function max_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        euint32 result = FHE.max(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function shl_euint32_uint8(externalEuint32 a, uint8 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 result = FHE.shl(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function shr_euint32_uint8(externalEuint32 a, uint8 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 result = FHE.shr(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function neg_euint32(externalEuint32 a, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 result = FHE.neg(aProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function not_euint32(externalEuint32 a, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 result = FHE.not(aProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function select_ebool_euint32_euint32(
        externalEbool control,
        externalEuint32 ifTrue,
        externalEuint32 ifFalse,
        bytes calldata inputProof
    ) external {
        ebool controlProc = FHE.fromExternal(control, inputProof);
        euint32 ifTrueProc = FHE.fromExternal(ifTrue, inputProof);
        euint32 ifFalseProc = FHE.fromExternal(ifFalse, inputProof);
        euint32 result = FHE.select(controlProc, ifTrueProc, ifFalseProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint32 = result;
    }

    function eq_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.eq(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function ne_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.ne(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function ge_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.ge(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function gt_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.gt(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function le_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.le(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function lt_euint32_euint32(externalEuint32 a, externalEuint32 b, bytes calldata inputProof) external {
        euint32 aProc = FHE.fromExternal(a, inputProof);
        euint32 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.lt(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }
}
