import { describe, it, expect } from "vitest";
import { buildViewModel } from "../src/model/index";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { fonts, validConfigInput } from "./fixtures";
import { renderProjectButtons, projectButtonAlt } from "../src/render/projectButtons";
import { validateAsset } from "../src/validateAssets";

const F = fonts();
const input = {
  ...validConfigInput(),
  projects: [
    { title: "Chanakya AI", subtitle: "賢者", description: "A study assistant.", tech: ["TypeScript"], repoUrl: "https://github.com/u/a", liveUrl: "https://a.example.com" },
    { title: "Sportify", subtitle: "競技", description: "Tracks matches.", tech: ["Python"], repoUrl: "https://github.com/u/b" },
  ],
};
const vm = buildViewModel(parseConfig(input), sampleStats, { fonts: F, sampleMode: false, projectRoot: process.cwd() });

describe("Project link buttons", () => {
  it("renders Code and Live when a live URL exists, only Code otherwise", () => {
    expect(renderProjectButtons(vm.projects[0], F).map((a) => a.filename)).toEqual(["project-1-code.svg", "project-1-live.svg"]);
    expect(renderProjectButtons(vm.projects[1], F).map((a) => a.filename)).toEqual(["project-2-code.svg"]);
  });
  it("uses descriptive alt text", () => {
    expect(projectButtonAlt(vm.projects[0], "code")).toBe("Code for Chanakya AI");
    expect(projectButtonAlt(vm.projects[0], "live")).toBe("Live demo of Chanakya AI");
  });
  it("satisfies the asset invariants (transparent canvas with own pill, outlined text, small, self-contained)", () => {
    for (const p of vm.projects) {
      for (const a of renderProjectButtons(p, F)) {
        expect(() => validateAsset(a)).not.toThrow();
        expect(a.svg).not.toContain("<text");
        expect(a.svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
        expect(a.background).toBe("transparent");
        expect(a.pill).toBeDefined();
        expect(a.bytes).toBeLessThan(20_000);
        expect(a.texts.every((t) => t.effectivePx >= 12)).toBe(true);
      }
    }
  });
  it("rejects a transparent asset that is not a project button or lacks a visible pill", () => {
    const [code] = renderProjectButtons(vm.projects[0], F);
    expect(() => validateAsset({ ...code, filename: "stats.svg", id: "stats" })).toThrow();
    expect(() => validateAsset({ ...code, pill: undefined })).toThrow();
    expect(() => validateAsset({ ...code, pill: { fill: "#FFFFFF", border: "#FFFFFF" } })).toThrow();
  });
  it("renders the Code-only button double width so its pill is centred under the card", () => {
    const [code] = renderProjectButtons(vm.projects[1], F);
    expect(code.viewBox.w).toBe(412);
    expect(renderProjectButtons(vm.projects[0], F)[0].viewBox.w).toBe(206);
  });
});
