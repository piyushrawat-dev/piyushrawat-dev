import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { groupThousands } from "../src/model/format";

describe("Property 9: thousands formatting round-trips", () => {
  it("groups digits by threes and strips back to the original integer", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000_000 }), (n) => {
        const s = groupThousands(n);
        expect(/^\d{1,3}(,\d{3})*$/.test(s)).toBe(true);
        expect(Number(s.replace(/,/g, ""))).toBe(n);
      }),
      { numRuns: 200 },
    );
  });
});
