import { describe, expect, it } from "vitest";
import { pageItems } from "./pagination";

describe("pageItems", () => {
  it.each([
    [1, 1, [1]],
    [1, 3, [1, 2, 3]],
    [3, 5, [1, 2, 3, 4, 5]],
    [4, 7, [1, 2, 3, 4, 5, 6, 7]],
    [1, 10, [1, 2, "gap", 10]],
    [5, 10, [1, "gap", 4, 5, 6, "gap", 10]],
    [10, 10, [1, "gap", 9, 10]],
    [3, 10, [1, 2, 3, 4, "gap", 10]],
    [8, 10, [1, "gap", 7, 8, 9, 10]],
  ] as const)("page %i of %i shows %j", (current, total, expected) => {
    expect(pageItems(current, total)).toEqual(expected);
  });

  it("never hides a single page behind a gap", () => {
    for (let total = 1; total <= 30; total++) {
      for (let current = 1; current <= total; current++) {
        const items = pageItems(current, total);
        items.forEach((item, index) => {
          if (item !== "gap") return;
          const before = items[index - 1];
          const after = items[index + 1];
          expect(typeof before === "number" && typeof after === "number").toBe(true);
          expect((after as number) - (before as number)).toBeGreaterThan(2);
        });
      }
    }
  });

  it("always includes the first, last, and current pages, in order", () => {
    for (let total = 1; total <= 30; total++) {
      for (let current = 1; current <= total; current++) {
        const numbers = pageItems(current, total).filter((item) => item !== "gap");
        expect(numbers[0]).toBe(1);
        expect(numbers[numbers.length - 1]).toBe(total);
        expect(numbers).toContain(current);
        expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
      }
    }
  });

  it("clamps out-of-range input to the nearest real page", () => {
    expect(pageItems(0, 5)).toEqual(pageItems(1, 5));
    expect(pageItems(99, 5)).toEqual(pageItems(5, 5));
    expect(pageItems(-4, 5)).toEqual([1, 2, "gap", 5]);
    expect(pageItems(Number.NaN, 3)).toEqual([1, 2, 3]);
    expect(pageItems(1, 0)).toEqual([]);
  });

  it("can show more neighbours", () => {
    expect(pageItems(10, 20, 2)).toEqual([1, "gap", 8, 9, 10, 11, 12, "gap", 20]);
  });
});
