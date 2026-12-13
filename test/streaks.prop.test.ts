import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { computeStreaks } from "../src/model/streaks";
import type { ContributionDay } from "../src/types";

// Independent reference: longest via run-length on a 0/1 string; current via the
// end-of-calendar rule written differently from the implementation.
function refLongest(counts: number[]): number {
  const runs = counts.map((c) => (c > 0 ? "1" : "0")).join("").split("0").map((s) => s.length);
  return runs.length ? Math.max(...runs) : 0;
}

function refCurrent(counts: number[]): number {
  if (counts.length === 0) return 0;
  const arr = counts.slice();
  if (arr[arr.length - 1] === 0) arr.pop();
  let n = 0;
  for (let i = arr.length - 1; i >= 0 && arr[i] > 0; i -= 1) n += 1;
  return n;
}

describe("Property 1: streak computation matches a reference scan", () => {
  it("matches the reference and keeps 0 <= current <= longest <= length", () => {
    fc.assert(
      fc.property(fc.array(fc.nat({ max: 4 }), { maxLength: 90 }), (counts) => {
        const days: ContributionDay[] = counts.map((count) => ({ date: "2000-01-01", count }));
        const { current, longest } = computeStreaks(days);

        expect(longest).toBe(refLongest(counts));
        expect(current).toBe(refCurrent(counts));

        expect(current).toBeGreaterThanOrEqual(0);
        expect(current).toBeLessThanOrEqual(longest);
        expect(longest).toBeLessThanOrEqual(counts.length);
      }),
      { numRuns: 200 },
    );
  });
});
