/**
 * Returns true when the input is a non-null object record and not an array.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && Array.isArray(value) === false;
}

/**
 * Returns true when the input is a record and not an array.
 */
export function isNonArrayRecord(value: unknown): value is Record<string, unknown> {
  return isRecord(value);
}
