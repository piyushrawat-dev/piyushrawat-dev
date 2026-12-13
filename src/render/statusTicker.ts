// Status_Ticker: the configured status lines shown one at a time, in order, then
// repeating, as a terminal typewriter. Each line types out glyph by glyph at a
// steady speed behind a block cursor, holds fully typed, backspaces faster than it
// was typed, then the next line types (Req 3.1, 3.2, 3.3).
//
// How it is drawn: every line is a static outline run in a monospace font, so each
// glyph is a fixed cell. A panel-coloured cover rect starts at the text origin and
// a block cursor rides on its left edge; both sit in one group whose translateX
// moves one cell per step (the animation uses step-end, so every keyframe is a
// held state). A line's group is visible only during its own slot. Animation
// touches transform and opacity only (Req 12.2). Under reduced motion every
// animation is off and the first line shows fully typed with a steady cursor
// (Req 12.5).
import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import { AssetBuilder, PALETTE, animatedStyle, type RenderedAsset } from "./svg";
import { drawText } from "./draw";
import { runWidth } from "../text/outline";
import { STATUS_FILE, idOf } from "./filenames";

const W = 840;
const H = 96;
const TEXT_X = 84; // text starts just right of the '>_' prompt
const BASELINE = 58;
const FONT_SIZE = 26;
/** Typing speed in characters per second. */
export const TYPE_CPS = 16;
/** Backspace speed in characters per second (2x typing). */
export const DELETE_CPS = 32;
/** Seconds a fully typed line stays on screen (Req 3.2: >= 2). */
export const HOLD_S = 2.5;
/** Seconds of empty prompt between a deleted line and the next one. */
export const PAUSE_S = 0.35;
/** Cursor blink period while a line holds: 1 Hz, one flash per second (Req 12.6: <= 3). */
export const BLINK_PERIOD_S = 1;

/** Length of one line's slot in the loop, derived from its character count. */
export function lineCycleSeconds(chars: number): number {
  return chars / TYPE_CPS + HOLD_S + chars / DELETE_CPS + PAUSE_S;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function pct(t: number, total: number): number {
  return Math.round((t / total) * 1e6) / 1e4;
}

interface Slot {
  chars: number;
  start: number;
  /** Time the last character has been typed (hold begins). */
  typed: number;
  /** Time the first backspace happens (hold ends). */
  holdEnd: number;
  /** Time the line is fully deleted. */
  end: number;
}

function schedule(counts: number[]): { slots: Slot[]; total: number } {
  const slots: Slot[] = [];
  let t = 0;
  for (const chars of counts) {
    const typed = t + chars / TYPE_CPS;
    const holdEnd = typed + HOLD_S;
    const end = holdEnd + chars / DELETE_CPS;
    slots.push({ chars, start: t, typed, holdEnd, end });
    t = end + PAUSE_S;
  }
  return { slots, total: t };
}

export function renderStatusTicker(vm: ViewModel, fonts: FontSet): RenderedAsset {
  const font = fonts["jetbrains-mono"];
  const lines = vm.status;
  const counts = lines.map((l) => [...l].length);
  const cell = runWidth("0", font, FONT_SIZE);
  const { slots, total } = schedule(counts);
  const cycle = round3(total);
  const px = (k: number) => `${Math.round(k * cell * 100) / 100}px`;

  // Cover/cursor group: one stop per typed or deleted character.
  const adv: Array<[number, number]> = [];
  slots.forEach((s) => {
    for (let j = 1; j <= s.chars; j += 1) adv.push([s.start + (j - 1) / TYPE_CPS, j]);
    for (let m = 0; m < s.chars; m += 1) adv.push([s.holdEnd + m / DELETE_CPS, s.chars - 1 - m]);
  });
  if (adv[0][0] > 0) adv.unshift([0, 0]);
  const advKf = adv.map(([t, k]) => `${pct(t, cycle)}%{transform:translateX(${px(k)})}`).join("");

  // Cursor blink: solid while typing and deleting, 1 Hz while a line holds.
  const blink: Array<[number, number]> = [[0, 1]];
  slots.forEach((s) => {
    for (let k = 1, t = BLINK_PERIOD_S / 2; t < HOLD_S - 1e-9; k += 1, t += BLINK_PERIOD_S / 2) {
      blink.push([s.typed + t, k % 2 === 1 ? 0 : 1]);
    }
  });
  const blinkKf = blink.map(([t, o]) => `${pct(t, cycle)}%{opacity:${o}}`).join("");

  // Line visibility: only the active line's group is shown.
  const lineKf = (i: number): string => {
    const s = slots[i];
    const stops: Array<[number, number]> = [];
    if (s.start > 0) stops.push([0, 0]);
    stops.push([s.start, 1], [s.end, 0]);
    return `@keyframes tk${i}{${stops.map(([t, o]) => `${pct(t, cycle)}%{opacity:${o}}`).join("")}}`;
  };

  const base =
    lines.map((_, i) => `.tk${i}{opacity:${i === 0 ? 1 : 0};animation:tk${i} ${cycle}s step-end infinite}`).join("") +
    `.adv{transform:translateX(${px(counts[0])});animation:adv ${cycle}s step-end infinite}` +
    `.blk{animation:blk ${cycle}s step-end infinite}`;
  const kf =
    lines.map((_, i) => lineKf(i)).join("") + `@keyframes adv{${advKf}}` + `@keyframes blk{${blinkKf}}`;
  const b = new AssetBuilder({ id: idOf(STATUS_FILE), filename: STATUS_FILE, w: W, h: H, displayedWidth: W, animated: true, style: animatedStyle(base + kf) });
  b.background(PALETTE.ink);
  // Static terminal-style prompt on the left.
  b.raw(`<path d="M28 38 l12 10 l-12 10" fill="none" stroke="${PALETTE.cyan}" stroke-width="3"/>`);
  b.raw(`<rect x="46" y="56" width="18" height="3" fill="${PALETTE.cyan}"/>`);
  // Each status line, left-aligned at the same spot; only the active one is visible.
  lines.forEach((line, i) => {
    drawText(b, {
      text: line,
      font,
      size: FONT_SIZE,
      x: TEXT_X,
      y: BASELINE,
      fill: PALETTE.cyan,
      className: `tk${i}`,
      field: `status[${i}]`,
      maxWidth: W - TEXT_X - 24,
    });
  });
  // Cover hides the not-yet-typed part; the block cursor rides on its left edge.
  b.raw(
    `<g class="adv"><rect x="${TEXT_X}" y="0" width="${W - TEXT_X}" height="${H}" fill="${PALETTE.ink}"/>` +
      `<rect class="blk" x="${TEXT_X + 1}" y="37" width="${Math.round((cell - 2) * 100) / 100}" height="28" fill="${PALETTE.cyan}"/></g>`,
  );
  return b.build();
}
