import { describe, it, expect } from "vitest";
import { buildViewModel } from "../src/model/index";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { fonts, validConfigInput } from "./fixtures";
import { renderHeroBanner } from "../src/render/heroBanner";
import { renderStatusTicker } from "../src/render/statusTicker";
import { renderFooterBanner } from "../src/render/footerBanner";

const F = fonts();
const vm = buildViewModel(parseConfig(validConfigInput()), sampleStats, { fonts: F, sampleMode: false, projectRoot: process.cwd() });
const hero = renderHeroBanner(vm, F);
const status = renderStatusTicker(vm, F);
const footer = renderFooterBanner(vm, F);

function styleOf(svg: string): string {
  return svg.slice(svg.indexOf("<style>") + 7, svg.indexOf("</style>"));
}

/** Balanced-brace extraction of a named @keyframes body. */
function keyframeBody(style: string, name: string): string {
  const m = new RegExp(`@keyframes\\s+${name}\\s*\\{`).exec(style);
  if (!m) return "";
  let depth = 1;
  let i = m.index + m[0].length;
  const start = i;
  for (; i < style.length && depth > 0; i += 1) {
    if (style[i] === "{") depth += 1;
    else if (style[i] === "}") depth -= 1;
  }
  return style.slice(start, i - 1);
}

function opacityStops(body: string): Array<{ pct: number; op: number }> {
  return [...body.matchAll(/([\d.]+)%\{opacity:([\d.]+)\}/g)]
    .map((m) => ({ pct: parseFloat(m[1]), op: parseFloat(m[2]) }))
    .sort((a, b) => a.pct - b.pct);
}

describe("Animation timing (Req 2.5, 3.2, 3.3, 12.1, 12.3, 12.6)", () => {
  it("includes a reduced-motion rule in every animated asset (Req 12.3)", () => {
    for (const asset of [hero, status, footer]) {
      expect(asset.animated).toBe(true);
      expect(styleOf(asset.svg)).toMatch(/prefers-reduced-motion/);
    }
  });

  it("draws the katana-stroke underline in ~1.2s and holds it (Req 2.5)", () => {
    const m = /animation:stroke\s+([\d.]+)s[^;}]*/.exec(styleOf(hero.svg));
    expect(m).not.toBeNull();
    expect(parseFloat((m as RegExpExecArray)[1])).toBeCloseTo(1.2, 5);
    expect((m as RegExpExecArray)[0]).toContain("forwards");
    // The stroke's resting state is fully drawn (offset 0) for the reduced-motion frame (Req 12.4).
    expect(styleOf(hero.svg)).toMatch(/\.stroke\{[^}]*stroke-dashoffset:0/);
  });

  it("holds each ticker line >=2.5s and keeps transitions <=0.4s (Req 3.2, 3.3)", () => {
    const style = styleOf(status.svg);
    const cycle = parseFloat((/tick0\s+([\d.]+)s/.exec(style) as RegExpExecArray)[1]);
    const stops = opacityStops(keyframeBody(style, "tick0"));
    const on = stops.filter((s) => s.op >= 0.999).map((s) => s.pct);
    const dwell = ((Math.max(...on) - Math.min(...on)) / 100) * cycle;
    const offAfter = Math.min(...stops.filter((s) => s.op <= 0.001 && s.pct > Math.max(...on)).map((s) => s.pct));
    const transition = ((offAfter - Math.max(...on)) / 100) * cycle;
    expect(dwell).toBeGreaterThanOrEqual(2.5);
    expect(transition).toBeLessThanOrEqual(0.4);
  });

  it("keeps every flicker and blink at most 3 flashes per second (Req 12.6)", () => {
    const style = styleOf(hero.svg);
    const names = [...style.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]).filter((n) => /flk|blink|flicker/i.test(n));
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      const dur = parseFloat((new RegExp(`animation:${name}\\s+([\\d.]+)s`).exec(style) as RegExpExecArray)[1]);
      const stops = opacityStops(keyframeBody(style, name));
      // Flash onsets (opacity rising to visible), treated cyclically.
      const onsets: number[] = [];
      let prev = stops[stops.length - 1].op;
      for (const s of stops) {
        if (s.op >= 0.9 && prev < 0.9) onsets.push((s.pct / 100) * dur);
        prev = s.op;
      }
      if (onsets.length >= 2) {
        const sorted = [...onsets].sort((a, b) => a - b);
        let minGap = dur - sorted[sorted.length - 1] + sorted[0];
        for (let i = 1; i < sorted.length; i += 1) minGap = Math.min(minGap, sorted[i] - sorted[i - 1]);
        expect(minGap).toBeGreaterThanOrEqual(1 / 3 - 1e-6);
      } else {
        // At most one flash per cycle; cycle length already far exceeds 1/3 s.
        expect(dur).toBeGreaterThanOrEqual(1 / 3);
      }
    }
  });

  it("shows only the first status line under reduced motion (Req 12.5)", () => {
    const style = styleOf(status.svg);
    expect(style).toMatch(/prefers-reduced-motion[^}]*\}[\s\S]*\.tk0\{opacity:1!important\}/);
  });
});
