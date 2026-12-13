// Stats_Card: the five Stats_Snapshot metrics with comma thousands separators,
// the snapshot date in the configured time zone, and the "SAMPLE DATA" label in
// sample mode (Req 7.1, 7.2, 7.4, 13.9).

import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { cardChrome, drawText } from "./draw";
import { STATS_FILE, idOf } from "./filenames";

const W = 400;
const H = 300;

export function renderStatsCard(vm: ViewModel, fonts: FontSet): RenderedAsset {
  const b = new AssetBuilder({ id: idOf(STATS_FILE), filename: STATS_FILE, w: W, h: H, displayedWidth: W });
  b.background(PALETTE.ink);
  b.raw(cardChrome(W, H, PALETTE.red, PALETTE.dim));

  b.raw(`<rect x="30" y="30" width="4" height="20" fill="${PALETTE.red}"/>`);
  drawText(b, { text: "STATS", font: fonts["montserrat-black"], size: 18, x: 44, y: 47, fill: PALETTE.paper });

  const rows: Array<[string, string]> = [
    ["COMMITS THIS YEAR", vm.stats.formatted.commitsThisYear],
    ["PULL REQUESTS", vm.stats.formatted.pullRequests],
    ["STARS EARNED", vm.stats.formatted.stars],
    ["CURRENT STREAK", vm.stats.formatted.currentStreak],
    ["LONGEST STREAK", vm.stats.formatted.longestStreak],
  ];

  let y = 88;
  for (const [label, value] of rows) {
    drawText(b, { text: label, font: fonts["jetbrains-mono"], size: 13, x: 30, y, fill: PALETTE.dim });
    drawText(b, { text: value, font: fonts["montserrat-black"], size: 24, x: W - 30, y: y + 4, fill: PALETTE.cyan, anchor: "end" });
    b.raw(`<rect x="30" y="${y + 14}" width="${W - 60}" height="1" fill="${PALETTE.dim}" opacity="0.25"/>`);
    y += 38;
  }

  // Snapshot label: the date (Req 7.2) or the sample badge (Req 13.9).
  if (vm.sampleMode) {
    b.raw(`<rect x="${W / 2 - 70}" y="266" width="140" height="22" rx="11" fill="${PALETTE.red}"/>`);
    drawText(b, { text: "SAMPLE DATA", font: fonts["jetbrains-mono"], size: 13, x: W / 2, y: 281, fill: PALETTE.paper, anchor: "middle" });
  } else {
    drawText(b, { text: `AS OF ${vm.snapshotLabel}`, font: fonts["jetbrains-mono"], size: 13, x: W / 2, y: 281, fill: PALETTE.dim, anchor: "middle" });
  }

  return b.build();
}
