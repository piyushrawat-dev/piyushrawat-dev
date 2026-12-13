import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildViewModel } from "../src/model/index";
import { hasIcon } from "../src/render/icons";
import { baseConfig, fonts } from "./fixtures";
import { sampleStats } from "../src/sample/sampleStats";
import type { ArsenalGroup } from "../src/config/schema";

const F = fonts();
const base = baseConfig();

const techArb = fc.oneof(
  fc.constantFrom("TypeScript", "Go", "Python", "React", "Rust", "Docker"),
  fc.string({ minLength: 1, maxLength: 10 }),
);

const groupArb: fc.Arbitrary<ArsenalGroup> = fc.record({
  category: fc.string({ minLength: 1, maxLength: 12 }),
  items: fc.array(techArb, { minLength: 1, maxLength: 8 }),
});

describe("Property 11: every technology yields exactly one tile", () => {
  it("renders one tile per tech, icon xor monogram, with unknown tech always a monogram", () => {
    fc.assert(
      fc.property(fc.array(groupArb, { minLength: 1, maxLength: 4 }), (arsenal) => {
        const vm = buildViewModel({ ...base, arsenal }, sampleStats, {
          fonts: F,
          sampleMode: false,
          projectRoot: process.cwd(),
        });

        expect(vm.arsenal.length).toBe(arsenal.length);
        vm.arsenal.forEach((group, gi) => {
          expect(group.category).toBe(arsenal[gi].category);
          expect(group.items.length).toBe(arsenal[gi].items.length);
          group.items.forEach((item, ii) => {
            const name = arsenal[gi].items[ii];
            expect(item.name).toBe(name);
            const isIcon = item.icon !== undefined;
            const isMono = item.monogram !== undefined;
            expect(isIcon !== isMono).toBe(true); // exactly one
            if (!hasIcon(name)) expect(isMono).toBe(true);
          });
        });
      }),
      { numRuns: 200 },
    );
  });
});
