import { describe, it, expect } from "vitest";
import { buildViewModel } from "../src/model/index";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { fonts, validConfigInput } from "./fixtures";
import { renderHeroBanner } from "../src/render/heroBanner";
import { renderStatusTicker, lineCycleSeconds, TYPE_CPS, DELETE_CPS, HOLD_S, BLINK_PERIOD_S } from "../src/render/statusTicker";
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

  it("types, holds >=2s, deletes faster than typing, and derives each line's cycle from its character count (Req 3.2, 3.3)", () => {
    const style = styleOf(status.svg);
    const counts = vm.status.map((l) => [...l].length);
    const total = counts.reduce((n, c) => n + lineCycleSeconds(c), 0);
    const cycle = parseFloat((/animation:adv\s+([\d.]+)s/.exec(style) as RegExpExecArray)[1]);
    expect(cycle).toBeCloseTo(total, 2);
    expect(TYPE_CPS).toBeGreaterThanOrEqual(14);
    expect(TYPE_CPS).toBeLessThanOrEqual(18);
    expect(DELETE_CPS).toBeGreaterThan(TYPE_CPS);
    expect(HOLD_S).toBeGreaterThanOrEqual(2);
    // Cursor/cover stops of the first line: one per typed char, then one per deleted char.
    const stops = [...keyframeBody(style, "adv").matchAll(/([\d.]+)%\{transform:translateX\(([\d.]+)px\)\}/g)].map((m) => ({ t: (parseFloat(m[1]) / 100) * cycle, x: parseFloat(m[2]) }));
    const n = counts[0];
    const cell = stops[0].x;
    const typed = stops.slice(0, n);
    expect(typed.map((s) => Math.round(s.x / cell))).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    const typeRate = (n - 1) / (typed[n - 1].t - typed[0].t);
    expect(typeRate).toBeGreaterThanOrEqual(14);
    expect(typeRate).toBeLessThanOrEqual(18.2);
    const del = stops.slice(n, 2 * n);
    expect(del.map((s) => Math.round(s.x / cell))).toEqual(Array.from({ length: n }, (_, i) => n - 1 - i));
    const hold = del[0].t - typed[n - 1].t;
    expect(hold).toBeGreaterThanOrEqual(2);
    const delRate = (n - 1) / (del[n - 1].t - del[0].t);
    expect(delRate).toBeGreaterThan(typeRate);
    // Each line is visible only in its own slot: its on/off stops are in order and non-overlapping.
    let prevEnd = 0;
    vm.status.forEach((_, i) => {
      const on = opacityStops(keyframeBody(style, "tk" + i)).filter((s) => s.op === 1);
      const off = opacityStops(keyframeBody(style, "tk" + i)).filter((s) => s.op === 0 && s.pct > on[0].pct);
      expect(on[0].pct).toBeGreaterThanOrEqual(prevEnd);
      expect(off[0].pct).toBeGreaterThan(on[0].pct);
      prevEnd = off[0].pct;
    });
  });
  it("blinks the block cursor at most 3 times per second (Req 12.6)", () => {
    const style = styleOf(status.svg);
    const cycle = parseFloat((/animation:blk\s+([\d.]+)s/.exec(style) as RegExpExecArray)[1]);
    const on = opacityStops(keyframeBody(style, "blk")).filter((s, i, a) => s.op === 1 && (i === 0 || a[i - 1].op === 0)).map((s) => (s.pct / 100) * cycle);
    expect(on.length).toBeGreaterThan(1);
    for (let i = 1; i < on.length; i += 1) {
      const gap = on[i] - on[i - 1];
      if (gap < HOLD_S) expect(gap).toBeGreaterThanOrEqual(1 / 3 - 1e-3);
    }
    expect(BLINK_PERIOD_S).toBeGreaterThanOrEqual(1 / 3);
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

  it("shows the first status line fully typed with a steady cursor under reduced motion (Req 12.5)", () => {
    const style = styleOf(status.svg);
    expect(style).toMatch(/prefers-reduced-motion[^}]*\{\*\{animation:none!important\}/);
    expect(style).toMatch(/\.tk0\{opacity:1;/);
    for (let i = 1; i < vm.status.length; i += 1) expect(style).toMatch(new RegExp("\\.tk" + i + "\\{opacity:0;"));
    const n = [...vm.status[0]].length;
    const base = parseFloat((/\.adv\{transform:translateX\(([\d.]+)px\)/.exec(style) as RegExpExecArray)[1]);
    const cell = parseFloat((/@keyframes adv\{[\d.]+%\{transform:translateX\(([\d.]+)px\)/.exec(style) as RegExpExecArray)[1]);
    expect(base).toBeCloseTo(n * cell, 1);
    expect(style).not.toMatch(/\.blk\{[^}]*opacity:0/);
  });
});
