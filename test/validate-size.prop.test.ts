import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { drawableConfigArb, assetsFrom } from "./arbitraries";
import { assertSize } from "../src/validateAssets";

const MAX = 409_600;

describe("Property 19: every asset stays within the size limit", () => {
  it("keeps the UTF-8 byte length of each asset at or below 400 KB", () => {
    fc.assert(
      fc.property(drawableConfigArb, fc.boolean(), (cfg, sample) => {
        for (const asset of assetsFrom(cfg, sample)) {
          expect(() => assertSize(asset)).not.toThrow();
          expect(Buffer.byteLength(asset.svg, "utf8")).toBeLessThanOrEqual(MAX);
        }
      }),
      { numRuns: 200 },
    );
  });
});
