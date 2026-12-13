import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readmeConfigArb, vmFrom } from "./arbitraries";
import { composeReadme } from "../src/readme";

const ALLOWED = new Set(["a", "br", "div", "img", "p", "picture", "source", "sub"]);

describe("Property 12: README uses only the allowed HTML elements", () => {
  it("emits only {a, br, div, img, p, picture, source, sub}", () => {
    fc.assert(
      fc.property(readmeConfigArb, fc.boolean(), (cfg, sample) => {
        const html = composeReadme(vmFrom(cfg, sample));
        for (const m of html.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)/g)) {
          expect(ALLOWED.has(m[1].toLowerCase())).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });
});
