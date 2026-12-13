// Arsenal_Card: technology tiles grouped under the configured category headings
// in order. Each icon is a single monochrome Theme_Palette colour; a technology
// with no icon in the set gets a Monogram_Tile instead (Req 6.1, 6.2, 6.3, 6.4).

import type { FontSet } from "../text/fonts";
import type { ArsenalGroupVM } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { cardChrome, drawText } from "./draw";
import { iconArtwork } from "./icons";
import { ARSENAL_FILE, idOf } from "./filenames";

const W = 840;
const COLS = 6;
const START_X = 32;
const PITCH = 130;
const TILE = 96;
const ROW_PITCH = 150;
const TOP = 36;

function groupRows(group: ArsenalGroupVM): number {
  return Math.ceil(group.items.length / COLS);
}

function totalHeight(groups: ArsenalGroupVM[]): number {
  let y = TOP;
  for (const g of groups) {
    y += 40; // heading
    y += groupRows(g) * ROW_PITCH;
    y += 16; // group gap
  }
  return y + 12;
}

export function renderArsenalCard(groups: ArsenalGroupVM[], fonts: FontSet): RenderedAsset {
  const H = totalHeight(groups);
  const b = new AssetBuilder({ id: idOf(ARSENAL_FILE), filename: ARSENAL_FILE, w: W, h: H, displayedWidth: W });
  b.background(PALETTE.ink);
  b.raw(cardChrome(W, H, PALETTE.cyan, PALETTE.dim));

  let y = TOP;
  for (const group of groups) {
    // Category heading with a short red tick.
    b.raw(`<rect x="${START_X}" y="${y + 4}" width="4" height="20" fill="${PALETTE.red}"/>`);
    drawText(b, { text: group.category, font: fonts["montserrat-black"], size: 18, x: START_X + 14, y: y + 21, fill: PALETTE.paper, field: "arsenal.category", maxWidth: W - 2 * START_X - 14 });
    y += 40;

    group.items.forEach((item, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const tx = START_X + col * PITCH;
      const ty = y + row * ROW_PITCH;

      b.raw(`<rect x="${tx}" y="${ty}" width="${TILE}" height="${TILE}" rx="12" fill="#11121A" stroke="${PALETTE.dim}" stroke-width="1"/>`);
      if (item.icon) {
        b.raw(iconArtwork(item.icon.path, item.icon.color, 52, tx + (TILE - 52) / 2, ty + 18));
      } else if (item.monogram) {
        drawText(b, { text: item.monogram, font: fonts["montserrat-black"], size: 34, x: tx + TILE / 2, y: ty + 60, fill: PALETTE.cyan, anchor: "middle", informational: false });
      }
      // Technology name (informational).
      drawText(b, { text: item.name, font: fonts["jetbrains-mono"], size: 13, x: tx + TILE / 2, y: ty + TILE + 18, fill: PALETTE.dim, anchor: "middle", field: "arsenal.items", maxWidth: PITCH - 12 });
    });

    y += groupRows(group) * ROW_PITCH + 16;
  }

  return b.build();
}
