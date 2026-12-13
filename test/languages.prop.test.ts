import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { languageBreakdown, type Exclusions } from "../src/model/languages";
import type { Repo } from "../src/types";

const LANG_POOL = ["TS", "JS", "Py", "Go", "Rs", "C", "Cpp", "Java", "Rb", "Sh", "Html", "Css"];
const REPO_POOL = ["alpha", "beta", "gamma", "delta", "epsilon"];

const langArb = fc.record({
  name: fc.constantFrom(...LANG_POOL),
  bytes: fc.nat({ max: 500_000 }),
  color: fc.constant("#123456"),
});

const repoArb: fc.Arbitrary<Repo> = fc.record({
  name: fc.constantFrom(...REPO_POOL),
  isFork: fc.boolean(),
  stars: fc.nat({ max: 1000 }),
  languages: fc.array(langArb, { maxLength: 8 }),
});

const exclArb: fc.Arbitrary<Exclusions> = fc.record({
  repos: fc.array(fc.constantFrom(...REPO_POOL), { maxLength: 3 }),
  languages: fc.array(fc.constantFrom(...LANG_POOL), { maxLength: 3 }),
});

/** Reference merge: name -> bytes over non-fork, non-excluded repos and languages. */
function expectedMerged(repos: Repo[], excl: Exclusions): Map<string, number> {
  const er = new Set(excl.repos);
  const el = new Set(excl.languages);
  const m = new Map<string, number>();
  for (const r of repos) {
    if (r.isFork || er.has(r.name)) continue;
    for (const l of r.languages) {
      if (el.has(l.name)) continue;
      m.set(l.name, (m.get(l.name) ?? 0) + l.bytes);
    }
  }
  for (const [k, v] of [...m]) if (v <= 0) m.delete(k);
  return m;
}

describe("Property 2: language grouping, exclusion and top-6 + Other", () => {
  it("excludes named repos/languages, caps at 6 named slices + Other, preserves bytes", () => {
    fc.assert(
      fc.property(fc.array(repoArb, { maxLength: 6 }), exclArb, (repos, excl) => {
        const slices = languageBreakdown(repos, excl);
        const merged = expectedMerged(repos, excl);
        const el = new Set(excl.languages);

        const named = slices.filter((s) => !s.isOther);
        const other = slices.filter((s) => s.isOther);

        // Excluded languages never appear as a named slice.
        for (const s of named) expect(el.has(s.name)).toBe(false);

        expect(named.length).toBeLessThanOrEqual(6);
        expect(other.length).toBeLessThanOrEqual(1);
        expect(other.length === 1).toBe(merged.size > 6);

        // Byte totals are preserved across the output slices.
        const outBytes = slices.reduce((sum, s) => sum + s.bytes, 0);
        const inBytes = [...merged.values()].reduce((a, b) => a + b, 0);
        expect(outBytes).toBe(inBytes);

        // Every named slice corresponds to a real merged language.
        for (const s of named) expect(merged.has(s.name)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});

describe("Property 3: percentages round to one decimal and sum to exactly 100.0", () => {
  it("emits one-decimal non-negative percentages summing to 100.0 for any non-empty distribution", () => {
    fc.assert(
      fc.property(fc.array(repoArb, { maxLength: 6 }), exclArb, (repos, excl) => {
        const slices = languageBreakdown(repos, excl);
        if (slices.length === 0) return; // empty distribution shows "NO DATA YET" instead

        let tenths = 0;
        for (const s of slices) {
          expect(s.percent).toBeGreaterThanOrEqual(0);
          // one decimal place: percent * 10 is an integer
          expect(Math.abs(s.percent * 10 - Math.round(s.percent * 10))).toBeLessThan(1e-9);
          tenths += Math.round(s.percent * 10);
        }
        expect(tenths).toBe(1000);
      }),
      { numRuns: 200 },
    );
  });
});
