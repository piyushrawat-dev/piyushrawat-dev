import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { drawableConfigArb, assetsFrom } from "./arbitraries";
import { assertAnimationSafe, animatedCssProps } from "../src/validateAssets";

const ALLOWED = new Set(["transform", "opacity", "stroke-dashoffset"]);

describe("Property 18: animated assets restrict properties and honour reduced motion", () => {
  it("limits keyframe properties to the allowed set and includes a reduced-motion rule", () => {
    fc.assert(
      fc.property(drawableConfigArb, fc.boolean(), (cfg, sample) => {
        for (const asset of assetsFrom(cfg, sample)) {
          expect(() => assertAnimationSafe(asset)).not.toThrow();
          if (!asset.animated) continue;
          const style = asset.svg.slice(asset.svg.indexOf("<style>") + 7, asset.svg.indexOf("</style>"));
          expect(style).toMatch(/prefers-reduced-motion/);
          for (const prop of animatedCssProps(asset.svg)) {
            expect(ALLOWED.has(prop)).toBe(true);
          }
          // Animated assets actually declare at least one animated property.
          expect(animatedCssProps(asset.svg).length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 200 },
    );
  });
});
