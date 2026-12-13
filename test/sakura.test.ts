import { describe, it, expect } from "vitest";
import { buildViewModel } from "../src/model/index";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { fonts, validConfigInput } from "./fixtures";
import { renderAllAssets } from "../src/render/index";
import { blossom, branch, flowerFall, loosePetal, sprig } from "../src/render/sakura";
import { validateAsset, validateBundle, animatedCssProps } from "../src/validateAssets";

const F = fonts();
const vm = buildViewModel(parseConfig(validConfigInput()), sampleStats, { fonts: F, sampleMode: false, projectRoot: process.cwd() });
const assets = renderAllAssets(vm, F);
const byName = new Map(assets.map((a) => [a.filename, a]));
const names = assets.map((a) => a.filename);

const HEADERS = ["sec-about.svg", "sec-works.svg", "sec-arsenal.svg", "sec-honors.svg", "sec-battle-log.svg"];
const CARDS = ["about.svg", "arsenal.svg", "honors.svg", "stats.svg", "languages.svg", "skyline.svg", ...names.filter((n) => /^project-\d+\.svg$/.test(n))];
const CLEAN = names.filter((n) => n === "status.svg" || /^link-/.test(n) || /^project-\d+-(code|live)\.svg$/.test(n));
const hasMotif = (svg: string) => /href="#s[bfl]"/.test(svg) || /id="s[bfl]"/.test(svg) || svg.includes("sksway") || /class="ssw"/.test(svg);

describe("Sakura helpers", () => {
  it("are deterministic for the same arguments", () => {
    expect(branch({ x: 10, y: 10, scale: 0.8, flip: true, blossoms: 3 })).toBe(branch({ x: 10, y: 10, scale: 0.8, flip: true, blossoms: 3 }));
    expect(blossom(1, 2)).toBe(blossom(1, 2));
    expect(flowerFall(1, 2, "pt pt0")).toContain('class="pt pt0"');
  });
  it("draws as many blossoms as requested, up to the anchors", () => {
    expect(branch({ x: 0, y: 0, blossoms: 3 }).match(/href="#sb"/g)?.length).toBe(3);
    expect(branch({ x: 0, y: 0 }).match(/href="#sb"/g)?.length).toBe(5);
  });
});

describe("Restrained sakura policy (Req 16)", () => {
  it("is present in the hero with the full branch and falling petals", () => {
    const hero = byName.get("hero.svg")!;
    expect(hero.svg.match(/href="#sb"/g)?.length).toBe(5);
    expect(hero.svg.match(/href="#sf"/g)?.length).toBe(6);
  });
  it("is present in the footer as a small branch with at most 3 falling petals", () => {
    const footer = byName.get("footer.svg")!;
    expect(footer.svg).toContain('href="#sb"');
    const falls = footer.svg.match(/href="#sf"/g)?.length ?? 0;
    expect(falls).toBeGreaterThan(0);
    expect(falls).toBeLessThanOrEqual(3);
    expect(footer.svg.match(/href="#sb"/g)?.length).toBeLessThanOrEqual(3);
  });
  it("gives every section header one small sprig: 2 blossoms and 1 petal in the right margin, clear of all text", () => {
    const pos = (svg: string, id: string) =>
      [...svg.matchAll(new RegExp(`<use href="#${id}" transform="translate\\(([-\\d.]+) ([-\\d.]+)\\)`, "g"))].map((m) => ({ x: +m[1], y: +m[2] }));
    for (const n of HEADERS) {
      const a = byName.get(n)!;
      expect(a.svg.match(/href="#sb"/g)?.length, n).toBe(2);
      expect(a.svg.match(/href="#sf"/g)?.length, n).toBe(1);
      expect(a.svg, n).not.toMatch(/class="pt|@keyframes/);
      const motif = [...pos(a.svg, "sb"), ...pos(a.svg, "sf")];
      expect(motif.length, n).toBe(3);
      for (const m of motif) {
        // Right ~18% of the 840px header, inside the canvas, with a 14px blossom allowance.
        expect(m.x, n).toBeGreaterThanOrEqual(840 * 0.82);
        expect(m.x, n).toBeLessThanOrEqual(840 - 20);
        expect(m.y, n).toBeGreaterThan(14);
        expect(m.y, n).toBeLessThan(112 - 8);
        for (const t of a.texts) {
          if (!t.box) continue;
          const b = t.box as unknown as { x: number; y: number; w: number; h: number };
          const clear = m.x + 14 < b.x || m.x - 14 > b.x + b.w || m.y + 14 < b.y || m.y - 14 > b.y + b.h;
          expect(clear, `${n} motif vs ${t.content}`).toBe(true);
        }
      }
    }
  });
  it("keeps the header sprig deterministic with only small variation between headers", () => {
    const sprigs = HEADERS.map((n) => byName.get(n)!.svg.match(/<path d="M842[^>]*stroke="#5A3A32"[^>]*>/)?.[0]);
    for (const s of sprigs) expect(s).toBeDefined();
    expect(new Set(sprigs).size).toBe(HEADERS.length);
  });
  it("draws the sprig with the shared helpers", () => {
    const s = sprig(0, 840, 112);
    expect(s.match(/href="#sb"/g)?.length).toBe(2);
    expect(s.match(/href="#sf"/g)?.length).toBe(1);
    expect(sprig(2, 840, 112)).toBe(sprig(2, 840, 112));
    expect(loosePetal(1, 2)).toContain('href="#sf"');
  });  it("is absent from every card, the ticker and the pills", () => {
    expect(CARDS.length).toBeGreaterThanOrEqual(8);
    for (const n of [...CARDS, ...CLEAN]) {
      expect(byName.get(n), n).toBeDefined();
      expect(hasMotif(byName.get(n)!.svg), n).toBe(false);
    }
  });
  it("keeps every asset valid, animation-safe, self-contained and within size limits", () => {
    for (const a of assets) validateAsset(a);
    validateBundle(assets);
    for (const name of ["hero.svg", "footer.svg", "status.svg"]) {
      const a = byName.get(name)!;
      expect(a.animated, name).toBe(true);
      expect(a.svg).toMatch(/prefers-reduced-motion/);
      for (const p of animatedCssProps(a.svg)) expect(["transform", "opacity", "stroke-dashoffset"]).toContain(p);
    }
  });
  it("renders byte-identically on repeated runs", () => {
    expect(renderAllAssets(vm, F).map((a) => a.svg)).toEqual(assets.map((a) => a.svg));
  });
});
