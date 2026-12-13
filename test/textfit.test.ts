import { describe, it, expect } from "vitest";
import { fonts, validConfigInput } from "./fixtures";
import { toOutline } from "../src/text/outline";
import { measureWidth, wrapWords } from "../src/text/wrap";
import { textWidth } from "../src/render/draw";
import { buildViewModel } from "../src/model/index";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { renderProjectCard } from "../src/render/projectCard";
import type { FontRole } from "../src/text/fonts";

const F = fonts();

describe("Text fit measurement matches the drawn outline (Req 5.4, 10.7)", () => {
  it("measures every run at exactly the outline width, so wrapped lines never overflow when drawn", () => {
    const samples = ["A6 k 7cwj A 8Q24T A2UAvQ 24uMO0 DuU BnB g", "AVAWAY To Ta Yo LT", "Chanakya AI", "Wave fi fl ffi", "1,248 PRs"];
    for (const name of ["montserrat-light", "montserrat-black", "jetbrains-mono"] as FontRole[]) {
      for (const s of samples) {
        const w = toOutline(s, F[name], 15).width;
        expect(measureWidth(s, F[name], 15)).toBeCloseTo(w, 9);
        expect(textWidth(s, F[name], 15)).toBeCloseTo(w, 9);
      }
    }
  });
  it("renders the description that used to overflow its Layout_Box by 1px", () => {
    const input = validConfigInput();
    input.projects[0].description = "A6 k 7cwj A 8Q24T A2UAvQ 24uMO0 DuU BnB g";
    const vm = buildViewModel(parseConfig(input), sampleStats, { fonts: F, sampleMode: false, projectRoot: process.cwd() });
    for (const line of vm.projects[0].descriptionLines) {
      expect(toOutline(line, F["montserrat-light"], 15).width).toBeLessThanOrEqual(360);
    }
    expect(() => renderProjectCard(vm.projects[0], F)).not.toThrow();
    expect(wrapWords(input.projects[0].description, F["montserrat-light"], 15, 360, 3).join(" ")).toBe(input.projects[0].description);
  });
});
