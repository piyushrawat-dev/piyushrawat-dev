import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { assignSectionNumerals, DAIJI } from "../src/model/numerals";

describe("Property 7: Daiji numerals are assigned sequentially", () => {
  it("gives the k-th section the length-k prefix of the Daiji list, in order", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: DAIJI.length }), (sections) => {
        const numbered = assignSectionNumerals(sections);

        expect(numbered.length).toBe(sections.length);
        numbered.forEach((n, k) => {
          expect(n.index).toBe(k);
          expect(n.section).toBe(sections[k]);
          expect(n.numeral).toBe(DAIJI[k]);
        });
        expect(numbered.map((n) => n.numeral)).toEqual([...DAIJI].slice(0, sections.length));
      }),
      { numRuns: 200 },
    );
  });
});
