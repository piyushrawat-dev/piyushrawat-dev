import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildSkyline, MIN_H, MAX_H, WEEKS } from "../src/model/skyline";
import type { ContributionDay } from "../src/types";

const DAY_MS = 86_400_000;
const START = Date.UTC(2023, 0, 1);

function calendar(counts: number[]): ContributionDay[] {
  return counts.map((count, i) => ({
    date: new Date(START + i * DAY_MS).toISOString().slice(0, 10),
    count,
  }));
}

const countsArb = fc.array(fc.nat({ max: 20 }), { minLength: 1, maxLength: 380 });

describe("Property 4: skyline height is monotonic and anchored", () => {
  it("keeps heights in range, non-decreasing in total, zero at MIN_H, max at MAX_H", () => {
    fc.assert(
      fc.property(countsArb, (counts) => {
        const weeks = buildSkyline(calendar(counts));
        const maxTotal = weeks.reduce((m, w) => Math.max(m, w.total), 0);

        for (const w of weeks) {
          expect(w.height).toBeGreaterThanOrEqual(MIN_H);
          expect(w.height).toBeLessThanOrEqual(MAX_H);
          if (w.total === 0) expect(w.height).toBe(MIN_H);
          if (maxTotal > 0 && w.total === maxTotal) expect(w.height).toBe(MAX_H);
        }

        const sorted = [...weeks].sort((a, b) => a.total - b.total);
        for (let i = 1; i < sorted.length; i += 1) {
          expect(sorted[i].height).toBeGreaterThanOrEqual(sorted[i - 1].height);
        }
      }),
      { numRuns: 200 },
    );
  });
});

describe("Property 5: skyline structure and lit windows", () => {
  it("returns exactly 52 weeks oldest-to-newest with one latest and litWindows in [0,7]", () => {
    fc.assert(
      fc.property(countsArb, (counts) => {
        const weeks = buildSkyline(calendar(counts));

        expect(weeks.length).toBe(WEEKS);
        for (let i = 1; i < weeks.length; i += 1) {
          expect(weeks[i - 1].weekStart < weeks[i].weekStart).toBe(true);
        }

        const latestFlags = weeks.filter((w) => w.isLatest);
        expect(latestFlags.length).toBe(1);
        expect(weeks[weeks.length - 1].isLatest).toBe(true);

        for (const w of weeks) {
          expect(w.litWindows).toBe(w.activeDays);
          expect(w.litWindows).toBeGreaterThanOrEqual(0);
          expect(w.litWindows).toBeLessThanOrEqual(7);
        }
      }),
      { numRuns: 200 },
    );
  });
});
