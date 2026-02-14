import assert from "node:assert/strict";

/**
 * Result shape returned by encrypted input builders used in E2E tests.
 */
export type EncryptedInputResult = {
  readonly handles: readonly string[];
  readonly inputProof: string;
};

/**
 * Narrowed encrypted input builder exposing one add method and encrypt.
 */
export type EncryptedInputBuilder<AddMethodName extends string> = {
  readonly [MethodName in AddMethodName]: (value: number) => void;
} & {
  readonly encrypt: () => Promise<EncryptedInputResult>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function assertEncryptedInputBuilderShape<AddMethodName extends string>(
  value: unknown,
  addMethodName: AddMethodName,
): asserts value is EncryptedInputBuilder<AddMethodName> {
  if (isRecord(value) === false) {
    throw new Error("Expected encrypted input builder object");
  }

  const addMethod = value[addMethodName];
  if (typeof addMethod !== "function") {
    throw new Error(
      `Expected encrypted input builder to expose ${addMethodName}`,
    );
  }

  const encrypt = value["encrypt"];
  if (typeof encrypt !== "function") {
    throw new Error("Expected encrypted input builder to expose encrypt");
  }
}

/**
 * Narrows an unknown encrypted input builder to the expected method surface.
 */
export function asEncryptedInputBuilder<AddMethodName extends string>(
  value: unknown,
  addMethodName: AddMethodName,
): EncryptedInputBuilder<AddMethodName> {
  assertEncryptedInputBuilderShape(value, addMethodName);
  return value;
}
