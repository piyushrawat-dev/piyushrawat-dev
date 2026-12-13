import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { drawableConfigArb, assetsFrom } from "./arbitraries";
import { assertLegible } from "../src/validateAssets";
import { contrastRatio, LIGHT_BACKGROUND, DARK_BACKGROUND, MIN_INFO_PX } from "../src/render/svg";

describe("Property 20: informational text is legible against its background", () => {
  it("meets the minimum effective size and contrast thresholds, with opaque non-header assets (project buttons excepted)", () => {
    fc.assert(
      fc.property(drawableConfigArb, fc.boolean(), (cfg, sample) => {
        for (const asset of assetsFrom(cfg, sample)) {
          expect(() => assertLegible(asset)).not.toThrow();

          if (!asset.isSectionHeader && !/^project-\d+-(code|live)\.svg$/.test(asset.filename)) expect(asset.background).not.toBe("transparent");

          for (const t of asset.texts) {
            if (!t.informational) continue;
            expect(t.effectivePx).toBeGreaterThanOrEqual(MIN_INFO_PX - 1e-6);
            if (asset.isSectionHeader) {
              expect(contrastRatio(t.fg, LIGHT_BACKGROUND)).toBeGreaterThanOrEqual(3 - 1e-6);
              expect(contrastRatio(t.fg, DARK_BACKGROUND)).toBeGreaterThanOrEqual(3 - 1e-6);
            } else {
              const ratio = contrastRatio(t.fg, t.bg);
              expect(ratio >= 4.5 - 1e-6 || (ratio >= 3 - 1e-6 && t.effectivePx >= 24 - 1e-6)).toBe(true);
            }
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});
