import { HardhatFhevmError } from "../error.js";

const MAX_USER_DECRYPT_CONTRACT_ADDRESSES = 10;
const MAX_USER_DECRYPT_DURATION_DAYS = 365n;
const SECONDS_PER_DAY = 86400n;

export function validateUserDecryptContractAddresses(
  contractAddresses: readonly string[],
): void {
  if (contractAddresses.length === 0) {
    throw new HardhatFhevmError("contractAddresses is empty");
  }

  if (contractAddresses.length > MAX_USER_DECRYPT_CONTRACT_ADDRESSES) {
    throw new HardhatFhevmError(
      `contractAddresses max length of ${MAX_USER_DECRYPT_CONTRACT_ADDRESSES} exceeded`,
    );
  }
}

export function validateUserDecryptDeadline(
  startTimestamp: string | number,
  durationDays: string | number,
): void {
  const durationDaysBigInt = BigInt(durationDays);
  const startTimestampBigInt = BigInt(startTimestamp);

  if (durationDaysBigInt === 0n) {
    throw new HardhatFhevmError("durationDays is null");
  }

  if (durationDaysBigInt > MAX_USER_DECRYPT_DURATION_DAYS) {
    throw new HardhatFhevmError(
      `durationDays is above max duration of ${MAX_USER_DECRYPT_DURATION_DAYS}`,
    );
  }

  const currentTimestamp = BigInt(Math.floor(Date.now() / 1000));

  if (startTimestampBigInt > currentTimestamp) {
    throw new HardhatFhevmError("startTimestamp is set in the future");
  }

  const durationInSeconds = durationDaysBigInt * SECONDS_PER_DAY;

  if (startTimestampBigInt + durationInSeconds < currentTimestamp) {
    throw new HardhatFhevmError("User decrypt request has expired");
  }
}

export function validateUserDecryptPublicKey(publicKey: string): void {
  if (publicKey.length === 0) {
    throw new HardhatFhevmError(
      "Invalid user decrypt publicKey: publicKey is empty",
    );
  }
}
