// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, ebool, euint64, externalEbool, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract TestOperatorsEuint64 is ZamaEthereumConfig {
    ebool public resEbool;
    euint64 public resEuint64;

    function add_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        euint64 result = FHE.add(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function sub_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        euint64 result = FHE.sub(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function mul_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        euint64 result = FHE.mul(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function and_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        euint64 result = FHE.and(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function or_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        euint64 result = FHE.or(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function xor_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        euint64 result = FHE.xor(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function div_euint64_uint64(externalEuint64 a, uint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 result = FHE.div(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function rem_euint64_uint64(externalEuint64 a, uint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 result = FHE.rem(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function min_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        euint64 result = FHE.min(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function max_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        euint64 result = FHE.max(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function shl_euint64_uint8(externalEuint64 a, uint8 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 result = FHE.shl(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function shr_euint64_uint8(externalEuint64 a, uint8 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 result = FHE.shr(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function neg_euint64(externalEuint64 a, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 result = FHE.neg(aProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function not_euint64(externalEuint64 a, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 result = FHE.not(aProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function select_ebool_euint64_euint64(
        externalEbool control,
        externalEuint64 ifTrue,
        externalEuint64 ifFalse,
        bytes calldata inputProof
    ) external {
        ebool controlProc = FHE.fromExternal(control, inputProof);
        euint64 ifTrueProc = FHE.fromExternal(ifTrue, inputProof);
        euint64 ifFalseProc = FHE.fromExternal(ifFalse, inputProof);
        euint64 result = FHE.select(controlProc, ifTrueProc, ifFalseProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint64 = result;
    }

    function eq_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.eq(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function ne_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.ne(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function ge_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.ge(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function gt_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.gt(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function le_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.le(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function lt_euint64_euint64(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        euint64 aProc = FHE.fromExternal(a, inputProof);
        euint64 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.lt(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }
}
