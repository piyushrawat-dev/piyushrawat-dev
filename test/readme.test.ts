import { describe, it, expect } from "vitest";
import { buildViewModel, type ViewModel } from "../src/model/index";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { fonts, validConfigInput } from "./fixtures";
import { composeReadme, README_COMMENT } from "../src/readme";

const F = fonts();

function vm(overrides: Record<string, unknown>): ViewModel {
  const input = { ...validConfigInput(), ...overrides };
  return buildViewModel(parseConfig(input), sampleStats, { fonts: F, sampleMode: false, projectRoot: process.cwd() });
}

function centerBlocks(html: string): string[] {
  return [...html.matchAll(/<div align="center">\n([\s\S]*?)\n<\/div>/g)].map((m) => m[1]);
}

const threeProjects = [
  { title: "Chanakya AI", subtitle: "賢者", description: "A focused study assistant.", tech: ["TypeScript"], repoUrl: "https://github.com/piyushrawat-dev/chanakya-ai", liveUrl: "https://chanakya.example.com" },
  { title: "Sportify", subtitle: "競技", description: "Tracks matches and stats.", tech: ["Python"], repoUrl: "https://github.com/piyushrawat-dev/sportify" },
  { title: "EcoTrack AI", subtitle: "環境", description: "Carbon footprint tracker.", tech: ["Go"], repoUrl: "https://github.com/piyushrawat-dev/ecotrack-ai" },
];

describe("README composition (Req 1.2, 1.3, 1.4, 1.8, 5.5, 5.6, 5.8, 5.9, 7.5)", () => {
  it("begins with the generated-file comment naming profile.config.json (Req 1.8)", () => {
    const html = composeReadme(vm({}));
    expect(html.startsWith(README_COMMENT)).toBe(true);
    expect(html).toContain("profile.config.json");
  });

  it("orders hero, ticker, link buttons, sections then footer (Req 1.2)", () => {
    const html = composeReadme(vm({}));
    const order = ["assets/hero.svg", "assets/status.svg", "assets/link-email.svg", "assets/sec-about.svg", "assets/footer.svg"];
    const idx = order.map((s) => html.indexOf(s));
    expect(idx.every((v) => v >= 0)).toBe(true);
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
  });

  it("uses the default section order when omitted (Req 1.4)", () => {
    const html = composeReadme(vm({}));
    const order = ["sec-about", "sec-works", "sec-arsenal", "sec-honors", "sec-battle-log"].map((s) => html.indexOf(`assets/${s}.svg`));
    expect(order.every((v) => v >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("lays out even project counts two per row at 49% (Req 5.5)", () => {
    const blocks = centerBlocks(composeReadme(vm({}))).filter((b) => b.includes("assets/project-"));
    expect(blocks.length).toBe(1);
    expect(blocks[0]).toContain("assets/project-1.svg");
    expect(blocks[0]).toContain("assets/project-2.svg");
    expect(blocks[0]).toContain('width="49%"');
  });

  it("centres an odd final project in its own row (Req 5.6)", () => {
    const blocks = centerBlocks(composeReadme(vm({ projects: threeProjects }))).filter((b) => b.includes("assets/project-"));
    expect(blocks.length).toBe(2);
    expect(blocks[0]).toContain("assets/project-1.svg");
    expect(blocks[0]).toContain("assets/project-2.svg");
    expect(blocks[1]).toContain("assets/project-3.svg");
    expect(blocks[1]).not.toContain("assets/project-1.svg");
  });

  it("links each card to its repo and shows repo and live text links (Req 5.7, 5.8, 5.9)", () => {
    const html = composeReadme(vm({ projects: threeProjects }));
    expect(html).toContain('<a href="https://github.com/piyushrawat-dev/chanakya-ai"><img src="assets/project-1.svg"');
    expect(html).toContain('<a href="https://github.com/piyushrawat-dev/chanakya-ai">Code</a>');
    expect(html).toContain('<a href="https://chanakya.example.com">Live</a>');
    // EcoTrack has no live URL, so no Live link should accompany project-3.
    const ecoRow = centerBlocks(html).find((b) => b.includes("assets/project-3.svg")) as string;
    expect(ecoRow).not.toContain(">Live</a>");
  });

  it("places Stats and Language side by side then the full-width skyline (Req 7.5)", () => {
    const blocks = centerBlocks(composeReadme(vm({})));
    const statsBlock = blocks.find((b) => b.includes("assets/stats.svg")) as string;
    expect(statsBlock).toContain("assets/languages.svg");
    expect((statsBlock.match(/width="49%"/g) ?? []).length).toBe(2);
    const skyBlock = blocks.find((b) => b.includes("assets/skyline.svg")) as string;
    expect(skyBlock).toContain('width="100%"');
    expect(skyBlock).not.toContain("assets/stats.svg");
  });

  it("places the palette-coloured visitor counter below the footer when enabled (Req 8.4)", () => {
    const html = composeReadme(vm({ options: { visitorCounter: true } }));
    expect(html).toContain("komarev.com/ghpvc");
    expect(html).toContain("color=E63946");
    expect(html.indexOf("komarev.com/ghpvc")).toBeGreaterThan(html.indexOf("assets/footer.svg"));
  });

  it("emits a clickable credential link for a linked Honor_Entry (Req 15.5)", () => {
    const html = composeReadme(
      vm({ honors: { achievements: [{ title: "Top Contributor", issuer: "AWS SBG", credentialUrl: "https://cred.example.com/1" }], certifications: [] } }),
    );
    expect(html).toContain('<a href="https://cred.example.com/1">Top Contributor — credential</a>');
  });

  it("omits the portfolio button unless a portfolio URL is set (Req 3.8)", () => {
    expect(composeReadme(vm({})).includes("assets/link-portfolio.svg")).toBe(false);
    const withPortfolio = vm({ links: { email: "piyushcode.z1@gmail.com", linkedin: "https://www.linkedin.com/in/rawatpiyush/", portfolio: "https://piyush.dev" } });
    expect(composeReadme(withPortfolio)).toContain("assets/link-portfolio.svg");
  });
});
