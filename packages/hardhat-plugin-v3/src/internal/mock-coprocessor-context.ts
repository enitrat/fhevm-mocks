import type { MockCoprocessor } from "@fhevm/mock-utils";

let activeMockCoprocessor: MockCoprocessor | undefined;

/**
 * Stores the active mock coprocessor instance used by decrypt helpers.
 */
export function setActiveMockCoprocessor(
  mockCoprocessor: MockCoprocessor | undefined,
): void {
  activeMockCoprocessor = mockCoprocessor;
}

/**
 * Returns the active mock coprocessor instance when available.
 */
export function getActiveMockCoprocessor():
  | MockCoprocessor
  | undefined {
  return activeMockCoprocessor;
}
