/**
 * Returns true when the input is a non-null object record.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Returns true when the input is a record and not an array.
 */
export function isNonArrayRecord(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Array.isArray(value) === false;
}
