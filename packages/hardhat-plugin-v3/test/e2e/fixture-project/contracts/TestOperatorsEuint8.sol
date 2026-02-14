// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, ebool, euint8, externalEuint8 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract TestOperatorsEuint8 is ZamaEthereumConfig {
    ebool public resEbool;
    euint8 public resEuint8;

    function add_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        euint8 result = FHE.add(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }

    function sub_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        euint8 result = FHE.sub(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }

    function mul_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        euint8 result = FHE.mul(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }

    function and_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        euint8 result = FHE.and(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }

    function or_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        euint8 result = FHE.or(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }

    function xor_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        euint8 result = FHE.xor(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }

    function div_euint8_uint8(externalEuint8 a, uint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 result = FHE.div(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }

    function rem_euint8_uint8(externalEuint8 a, uint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 result = FHE.rem(aProc, b);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }

    function eq_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.eq(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function ne_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.ne(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function ge_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.ge(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function gt_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.gt(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function le_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.le(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }

    function lt_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.lt(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }
}
