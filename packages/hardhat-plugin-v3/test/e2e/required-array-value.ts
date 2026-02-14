/**
 * Returns an array item at the requested index and throws when missing.
 */
export function getRequiredArrayValue<ValueType>(
  values: readonly ValueType[],
  index: number,
  message: string,
): ValueType {
  const value = values[index];

  if (value === undefined) {
    throw new Error(message);
  }

  return value;
}
