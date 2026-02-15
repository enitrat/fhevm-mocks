import { HardhatFhevmError } from "../error.js";

const MAX_SAFE_INTEGER_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray(value) === false
  );
}

export function parseNonNegativeSafeIntegerOrUndefined(
  value: unknown,
): number | undefined {
  if (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }

  if (
    typeof value === "bigint" &&
    value >= 0n &&
    value <= MAX_SAFE_INTEGER_BIGINT
  ) {
    return Number(value);
  }

  if (typeof value === "string") {
    try {
      const parsedValue = BigInt(value);
      if (parsedValue >= 0n && parsedValue <= MAX_SAFE_INTEGER_BIGINT) {
        return Number(parsedValue);
      }
    } catch {
      return undefined;
    }
  }

  return undefined;
}

export function parseNonNegativeSafeInteger(
  value: unknown,
  label: string,
): number {
  const parsedValue = parseNonNegativeSafeIntegerOrUndefined(value);
  if (parsedValue !== undefined) {
    return parsedValue;
  }

  throw new HardhatFhevmError(
    `Expected ${label} to be a non-negative safe integer, received '${String(value)}'`,
  );
}
