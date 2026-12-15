import { describe, expect, it } from "vitest";
import { registeredOperations } from "@/server/http/registry";
import { operationMatrix } from "./matrix";

// Importing every module's actions file registers its operations.
import.meta.glob("/src/modules/*/actions.ts", { eager: true });

describe("authorization matrix coverage", () => {
  it("finds the registered operations", () => {
    expect(registeredOperations().size).toBeGreaterThan(0);
  });

  it("lists every registered operation with the access level it actually enforces", () => {
    const registered = Object.fromEntries(registeredOperations());
    const declared = Object.fromEntries(
      Object.entries(operationMatrix).map(([name, entry]) => [name, entry.access]),
    );

    expect(registered).toEqual(declared);
  });

  it("explains who may use each operation", () => {
    for (const [name, entry] of Object.entries(operationMatrix)) {
      expect(entry.who.length, `${name} needs a description`).toBeGreaterThan(10);
    }
  });
});
