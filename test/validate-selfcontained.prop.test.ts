import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { drawableConfigArb, assetsFrom } from "./arbitraries";
import { assertSelfContained } from "../src/validateAssets";

describe("Property 17: every asset is self-contained with no live text", () => {
  it("has no <text> element and no external href/src/url() in any asset", () => {
    fc.assert(
      fc.property(drawableConfigArb, fc.boolean(), (cfg, sample) => {
        for (const asset of assetsFrom(cfg, sample)) {
          expect(() => assertSelfContained(asset)).not.toThrow();
          expect(/<text[\s/>]/i.test(asset.svg)).toBe(false);
          // Any url(...) must reference a local fragment.
          for (const m of asset.svg.matchAll(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi)) {
            expect(m[2].startsWith("#")).toBe(true);
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});
