// Commit_Skyline: one building per week for the 52 most recent weeks (oldest on
// the left), height a non-decreasing function of the week's total, lit windows
// equal to the week's active days, the most recent week in Accent_Red, drawn full
// width, with the sample-mode label (Req 7.6, 7.7, 7.10, 7.11, 13.9).

import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { cardChrome, drawText, round } from "./draw";
import { SKYLINE_FILE, idOf } from "./filenames";

const W = 840;
const H = 240;
const START_X = 30;
const PITCH = 15;
const BUILDING_W = 11;
const BASELINE = 196;

export function renderSkylineCard(vm: ViewModel, fonts: FontSet): RenderedAsset {
  const b = new AssetBuilder({ id: idOf(SKYLINE_FILE), filename: SKYLINE_FILE, w: W, h: H, displayedWidth: W });
  b.background(PALETTE.ink);
  b.raw(cardChrome(W, H, PALETTE.cyan, PALETTE.dim));

  b.raw(`<rect x="30" y="30" width="4" height="20" fill="${PALETTE.red}"/>`);
  drawText(b, { text: "COMMIT SKYLINE", font: fonts["montserrat-black"], size: 18, x: 44, y: 47, fill: PALETTE.paper });

  // Ground line.
  b.raw(`<rect x="${START_X}" y="${BASELINE + 1}" width="${52 * PITCH}" height="1.5" fill="${PALETTE.dim}" opacity="0.6"/>`);

  vm.skyline.forEach((week, i) => {
    const h = round(week.height);
    const bx = START_X + i * PITCH;
    const top = round(BASELINE - h);
    const bodyFill = week.isLatest ? PALETTE.red : "#17262E";
    const edge = week.isLatest ? PALETTE.pink : PALETTE.cyan;
    b.raw(`<rect x="${bx}" y="${top}" width="${BUILDING_W}" height="${h}" fill="${bodyFill}"/>`);
    b.raw(`<rect x="${bx}" y="${top}" width="${BUILDING_W}" height="2" fill="${edge}"/>`);

    // Lit windows: one per active day, stacked from the base upward, within the body.
    const winColor = week.isLatest ? PALETTE.paper : PALETTE.cyan;
    const capacity = Math.max(0, Math.floor((h - 6) / 7));
    const lit = Math.min(week.litWindows, capacity);
    for (let k = 0; k < lit; k += 1) {
      const wy = round(BASELINE - 6 - k * 7);
      b.raw(`<rect x="${bx + 3}" y="${wy}" width="5" height="4" fill="${winColor}" opacity="0.9"/>`);
    }
  });

  // Direction captions (decorative) and the sample badge.
  drawText(b, { text: "OLDEST", font: fonts["jetbrains-mono"], size: 11, x: START_X, y: 222, fill: PALETTE.dim, informational: false });
  drawText(b, { text: "NEWEST", font: fonts["jetbrains-mono"], size: 11, x: START_X + 52 * PITCH, y: 222, fill: PALETTE.dim, anchor: "end", informational: false });

  if (vm.sampleMode) {
    b.raw(`<rect x="${W / 2 - 70}" y="210" width="140" height="22" rx="11" fill="${PALETTE.red}"/>`);
    drawText(b, { text: "SAMPLE DATA", font: fonts["jetbrains-mono"], size: 13, x: W / 2, y: 225, fill: PALETTE.paper, anchor: "middle" });
  }

  return b.build();
}
