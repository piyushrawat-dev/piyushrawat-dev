import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readmeConfigArb, vmFrom } from "./arbitraries";
import { composeReadme } from "../src/readme";
import { sectionFile } from "../src/render/filenames";

describe("Property 8: every section begins with its header", () => {
  it("places exactly one Section_Header per enabled section, count equal to section count", () => {
    fc.assert(
      fc.property(readmeConfigArb, (cfg) => {
        const vm = vmFrom(cfg);
        const html = composeReadme(vm);

        const headerCount = (html.match(/assets\/sec-[a-z-]+\.svg/g) ?? []).length;
        expect(headerCount).toBe(vm.sections.length);

        let cursor = 0;
        for (const section of vm.sections) {
          const marker = `assets/${sectionFile(section.id)}`;
          // Exactly one occurrence of this header.
          const occurrences = html.split(marker).length - 1;
          expect(occurrences).toBe(1);
          // Headers appear in section order.
          const at = html.indexOf(marker);
          expect(at).toBeGreaterThan(cursor);
          cursor = at;
        }
      }),
      { numRuns: 200 },
    );
  });
});
