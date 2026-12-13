// Status_Ticker: the configured status lines shown one at a time, in order, then
// repeating. Each line holds fully visible for DWELL seconds and fades over a
// short neon-flicker TRANSITION. Under reduced motion only the first line shows
// (Req 3.1, 3.2, 3.3, 12.5). Animation touches opacity only (Req 12.2).

import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { drawText } from "./draw";
import { STATUS_FILE, idOf } from "./filenames";

const W = 840;
const H = 96;
const DWELL = 2.6; // seconds each line is fully visible (Req 3.2: >= 2.5)
const TRANS = 0.3; // seconds of fade between lines (Req 3.3: <= 0.4)
const SLOT = DWELL + TRANS;

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function keyframesFor(i: number, cycle: number): string {
  const on = round3((i * SLOT) / cycle * 100);
  const full = round3((i * SLOT + DWELL) / cycle * 100);
  const off = round3(((i + 1) * SLOT) / cycle * 100);
  if (i === 0) {
    return `@keyframes tick0{0%{opacity:1}${full}%{opacity:1}${off}%{opacity:0}100%{opacity:0}}`;
  }
  const pre = round3(Math.max(0, on - 0.001));
  return `@keyframes tick${i}{0%{opacity:0}${pre}%{opacity:0}${on}%{opacity:1}${full}%{opacity:1}${off}%{opacity:0}100%{opacity:0}}`;
}

export function renderStatusTicker(vm: ViewModel, fonts: FontSet): RenderedAsset {
  const lines = vm.status;
  const cycle = round3(lines.length * SLOT);

  const selectors = lines.map((_, i) => `.tk${i}`).join(",");
  const base = lines.map((_, i) => `.tk${i}{opacity:0;animation:tick${i} ${cycle}s linear infinite}`).join("");
  const kf = lines.map((_, i) => keyframesFor(i, cycle)).join("");
  const reduce = `@media (prefers-reduced-motion:reduce){${selectors}{animation:none!important}.tk0{opacity:1!important}}`;
  const style = base + kf + reduce;

  const b = new AssetBuilder({ id: idOf(STATUS_FILE), filename: STATUS_FILE, w: W, h: H, displayedWidth: W, animated: true, style });
  b.background(PALETTE.ink);

  // Static terminal-style prompt on the left.
  b.raw(`<path d="M28 38 l12 10 l-12 10" fill="none" stroke="${PALETTE.cyan}" stroke-width="3"/>`);
  b.raw(`<rect x="46" y="56" width="18" height="3" fill="${PALETTE.cyan}"/>`);

  // Each status line, stacked in the same spot, cycled by its own animation.
  lines.forEach((line, i) => {
    drawText(b, {
      text: line,
      font: fonts["jetbrains-mono"],
      size: 26,
      x: W / 2 + 20,
      y: 58,
      fill: PALETTE.cyan,
      anchor: "middle",
      className: `tk${i}`,
      field: `status[${i}]`,
    });
  });

  return b.build();
}
