export type Access = "public" | "user" | "staff";

const registry = new Map<string, Access>();

// Every Server Action and protected route declares its access level here, so a test can fail the
// build when an operation has no authorization-matrix entry.
export function registerOperation(name: string, access: Access): void {
  const existing = registry.get(name);
  if (existing !== undefined && existing !== access) {
    throw new Error(`Operation "${name}" is already registered with access "${existing}".`);
  }
  registry.set(name, access);
}

export function registeredOperations(): ReadonlyMap<string, Access> {
  return registry;
}
