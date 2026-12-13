import { describe, it, expect } from "vitest";
import { buildViewModel, type ViewModel } from "../src/model/index";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { fonts, validConfigInput } from "./fixtures";
import { monogram } from "../src/render/icons";
import { renderAboutCard } from "../src/render/aboutCard";
import { renderArsenalCard } from "../src/render/arsenalCard";
import { renderHonorsCard } from "../src/render/honorsCard";
import { renderStatsCard } from "../src/render/statsCard";
import { renderLanguageCard } from "../src/render/languageCard";
import { renderSkylineCard } from "../src/render/skylineCard";
import { PALETTE } from "../src/render/svg";

const F = fonts();

function vm(overrides: Record<string, unknown>): ViewModel {
  const input = { ...validConfigInput(), ...overrides };
  return buildViewModel(parseConfig(input), sampleStats, { fonts: F, sampleMode: false, projectRoot: process.cwd() });
}

function contentsOf(texts: { content: string }[]): string[] {
  return texts.map((t) => t.content);
}

describe("Arsenal card (Req 6.2, 6.4)", () => {
  const v = vm({
    arsenal: [
      { category: "Languages", items: ["TypeScript", "Zphinx"] },
      { category: "Cloud", items: ["Docker"] },
    ],
  });
  const a = renderArsenalCard(v.arsenal, F);
  const contents = contentsOf(a.texts);

  it("groups tiles under the category headings in order", () => {
    expect(contents[0]).toBe("Languages");
    expect(contents.indexOf("Cloud")).toBeGreaterThan(contents.indexOf("TypeScript"));
    expect(contents).toContain("TypeScript");
    expect(contents).toContain("Docker");
  });

  it("draws an icon for a known tech and a monogram for an unknown one", () => {
    expect(a.svg).toContain("scale("); // Simple Icons artwork for TypeScript/Docker
    expect(contents).toContain(monogram("Zphinx")); // "ZP" monogram fallback
    expect(contents).toContain("Zphinx");
  });
});

describe("Honors card (Req 15.1, 15.4, 15.6, 15.7)", () => {
  const v = vm({
    honors: {
      achievements: [{ title: "Top Contributor", issuer: "AWS SBG", date: "2024", credentialUrl: "https://cred.example.com/1" }],
      certifications: [],
    },
  });
  const a = renderHonorsCard(v.honors, F);
  const contents = contentsOf(a.texts);

  it("orders Achievements before Certifications and shows title/issuer/date", () => {
    expect(contents.indexOf("Achievements")).toBeGreaterThanOrEqual(0);
    expect(contents.indexOf("Achievements")).toBeLessThan(contents.indexOf("Certifications"));
    expect(contents.join(" ")).toContain("Top Contributor");
    expect(contents).toContain("AWS SBG");
    expect(contents).toContain("2024");
  });

  it("renders a placeholder for the empty kind and styles the two kinds distinctly", () => {
    expect(v.honors[1].items[0].placeholder).toBe(true);
    expect(contents.join(" ")).toContain(v.honors[1].items[0].title); // coming-soon text
    expect(a.svg).toContain("l3.5 8"); // medal star (achievement)
    expect(a.svg).toMatch(/width="60" height="6"/); // scroll rolled end (certification)
  });
});

describe("Stats card (Req 7.1)", () => {
  it("shows the five metrics with comma formatting", () => {
    const v = vm({});
    const contents = contentsOf(renderStatsCard(v, F).texts);
    expect(contents).toContain(v.stats.formatted.commitsThisYear); // "1,248"
    expect(contents).toContain(v.stats.formatted.pullRequests);
    expect(contents).toContain(v.stats.formatted.stars);
    expect(contents).toContain(v.stats.formatted.currentStreak);
    expect(contents).toContain(v.stats.formatted.longestStreak);
  });
});

describe("Language card (Req 7.13, 7.16)", () => {
  it('folds the long tail into "Other"', () => {
    const v = vm({});
    expect(v.languages.some((s) => s.isOther)).toBe(true);
    expect(contentsOf(renderLanguageCard(v, F).texts)).toContain("Other");
  });

  it('shows "NO DATA YET" when no languages remain', () => {
    const v = vm({
      languageExclusions: {
        languages: ["TypeScript", "JavaScript", "CSS", "Python", "HTML", "Go", "Rust", "Shell", "Dockerfile"],
        repos: [],
      },
    });
    expect(v.languages.length).toBe(0);
    expect(contentsOf(renderLanguageCard(v, F).texts)).toContain("NO DATA YET");
  });
});

describe("Skyline card (Req 7.11)", () => {
  it("draws the most recent week's building in Accent_Red", () => {
    const v = vm({});
    const a = renderSkylineCard(v, F);
    // The latest week sits at the far right (x = 30 + 51*15 = 795).
    expect(v.skyline[v.skyline.length - 1].isLatest).toBe(true);
    expect(a.svg).toMatch(new RegExp(`x="795"[^>]*fill="${PALETTE.red}"`));
  });
});

describe("About card name block (Req 4.1)", () => {
  it("draws the eyebrow, the two-tone display name and keeps the 264px height", () => {
    const a = renderAboutCard(vm({}), F);
    const byContent = (s: string) => a.texts.find((t) => t.content === s);
    const first = vm({}).identity.firstName;
    const sur = vm({}).identity.surname;
    expect(byContent("DEVELOPER")?.fg).toBe(PALETTE.red);
    expect(byContent(first)?.fg).toBe(PALETTE.paper);
    expect(byContent(sur)?.fg).toBe(PALETTE.pink);
    expect(a.viewBox.h).toBe(264);
  });
});
