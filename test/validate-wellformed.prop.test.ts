import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { drawableConfigArb, assetsFrom } from "./arbitraries";
import { assertWellFormed, parseSvgDocument } from "../src/validateAssets";

describe("Property 16: every asset is well-formed, namespaced and has a viewBox", () => {
  it("parses every generated asset as SVG-namespaced XML carrying a viewBox", () => {
    fc.assert(
      fc.property(drawableConfigArb, fc.boolean(), (cfg, sample) => {
        for (const asset of assetsFrom(cfg, sample)) {
          expect(() => assertWellFormed(asset)).not.toThrow();
          const root = parseSvgDocument(asset.svg);
          expect(root.name).toBe("svg");
          expect(root.attrs.xmlns).toBe("http://www.w3.org/2000/svg");
          expect(root.attrs.viewBox).toBeTruthy();
        }
      }),
      { numRuns: 200 },
    );
  });
});
