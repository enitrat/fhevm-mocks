import assert from "node:assert/strict";

export type EncryptedInputResult = {
  readonly handles: readonly string[];
  readonly inputProof: string;
};

export type EncryptedInputBuilder<AddMethodName extends string> = {
  readonly [MethodName in AddMethodName]: (value: number) => void;
} & {
  readonly encrypt: () => Promise<EncryptedInputResult>;
};

export function asEncryptedInputBuilder<AddMethodName extends string>(
  value: unknown,
  addMethodName: AddMethodName,
): EncryptedInputBuilder<AddMethodName> {
  assert.equal(typeof value, "object");
  assert.notEqual(value, null);

  const builder = value as Partial<EncryptedInputBuilder<AddMethodName>>;
  const addMethod = builder[addMethodName];
  const encrypt = builder["encrypt"];

  if (typeof addMethod !== "function") {
    throw new Error(
      `Expected encrypted input builder to expose ${addMethodName}`,
    );
  }

  if (typeof encrypt !== "function") {
    throw new Error("Expected encrypted input builder to expose encrypt");
  }

  return {
    [addMethodName]: addMethod,
    encrypt,
  } as EncryptedInputBuilder<AddMethodName>;
}
