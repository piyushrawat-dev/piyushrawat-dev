// Language_Card: up to 6 languages plus "Other" with one-decimal percentages as a
// stacked bar and legend, the "NO DATA YET" empty state, and the sample-mode label
// (Req 7.12, 7.13, 7.15, 7.16, 13.9).

import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import type { LanguageSlice } from "../model/languages";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { cardChrome, drawText, round } from "./draw";
import { LANGUAGES_FILE, idOf } from "./filenames";

const W = 400;
const H = 300;
const BAR_X = 30;
const BAR_W = 340;

function drawBar(b: AssetBuilder, slices: LanguageSlice[]): void {
  let x = BAR_X;
  slices.forEach((s) => {
    const w = round((s.percent / 100) * BAR_W);
    b.raw(`<rect x="${round(x)}" y="70" width="${w}" height="22" fill="${s.color}"/>`);
    x += w;
  });
  b.raw(`<rect x="${BAR_X}" y="70" width="${BAR_W}" height="22" rx="4" fill="none" stroke="${PALETTE.dim}" stroke-width="1" opacity="0.5"/>`);
}

export function renderLanguageCard(vm: ViewModel, fonts: FontSet): RenderedAsset {
  const b = new AssetBuilder({ id: idOf(LANGUAGES_FILE), filename: LANGUAGES_FILE, w: W, h: H, displayedWidth: W });
  b.background(PALETTE.ink);
  b.raw(cardChrome(W, H, PALETTE.cyan, PALETTE.dim));

  b.raw(`<rect x="30" y="30" width="4" height="20" fill="${PALETTE.cyan}"/>`);
  drawText(b, { text: "LANGUAGES", font: fonts["montserrat-black"], size: 18, x: 44, y: 47, fill: PALETTE.paper });

  if (vm.languages.length === 0) {
    drawText(b, { text: "NO DATA YET", font: fonts["montserrat-black"], size: 28, x: W / 2, y: 150, fill: PALETTE.dim, anchor: "middle" });
    drawText(b, { text: "languages appear after the first refresh", font: fonts["montserrat-light"], size: 13, x: W / 2, y: 178, fill: PALETTE.dim, anchor: "middle", informational: false });
  } else {
    drawBar(b, vm.languages);
    let y = 122;
    for (const slice of vm.languages) {
      b.raw(`<rect x="30" y="${y - 11}" width="13" height="13" rx="2" fill="${slice.color}"/>`);
      drawText(b, { text: slice.name, font: fonts["montserrat-light"], size: 14, x: 52, y, fill: PALETTE.paper, field: "languages" });
      drawText(b, { text: `${slice.percent.toFixed(1)}%`, font: fonts["jetbrains-mono"], size: 14, x: W - 30, y, fill: PALETTE.cyan, anchor: "end" });
      y += 23;
    }
  }

  if (vm.sampleMode) {
    b.raw(`<rect x="${W / 2 - 70}" y="266" width="140" height="22" rx="11" fill="${PALETTE.red}"/>`);
    drawText(b, { text: "SAMPLE DATA", font: fonts["jetbrains-mono"], size: 13, x: W / 2, y: 281, fill: PALETTE.paper, anchor: "middle" });
  }

  return b.build();
}
