// Honors_Card: achievements as medal roundels and certifications as certificate
// scrolls (visually distinct), each showing title/issuer/date, with a dimmed
// Placeholder_Honor for an empty kind. Titles are pre-wrapped to <=2 lines by the
// view model. Credential URLs are surfaced as a visible cue here and emitted as a
// clickable text link by the README composer, so every asset stays self-contained
// (Req 15.1-15.8).

import type { FontSet } from "../text/fonts";
import type { HonorGroupVM, HonorItemVM } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { cardChrome, drawText } from "./draw";
import { HONORS_FILE, idOf } from "./filenames";

const W = 840;
const TOP = 36;
const ITEM_H = 94;
const HEADING_H = 40;
const GROUP_GAP = 18;

function totalHeight(groups: HonorGroupVM[]): number {
  let y = TOP;
  for (const g of groups) {
    y += HEADING_H + g.items.length * ITEM_H + GROUP_GAP;
  }
  return y + 8;
}

/** Medal roundel for achievements: a ringed disc with a star. */
function medal(cx: number, cy: number, accent: string, dimmed: boolean): string {
  const op = dimmed ? 0.35 : 1;
  const star = `M${cx} ${cy - 12} l3.5 8 h8.5 l-7 5.5 l2.7 8.5 l-7.7 -5.2 l-7.7 5.2 l2.7 -8.5 l-7 -5.5 h8.5 Z`;
  return (
    `<g opacity="${op}">` +
    `<circle cx="${cx}" cy="${cy}" r="24" fill="none" stroke="${accent}" stroke-width="3"/>` +
    `<circle cx="${cx}" cy="${cy}" r="17" fill="${accent}" opacity="0.18"/>` +
    `<path d="${star}" fill="${accent}"/>` +
    `<path d="M${cx - 10} ${cy + 22} l-6 16 l16 -8 l16 8 l-6 -16" fill="none" stroke="${accent}" stroke-width="3"/>` +
    `</g>`
  );
}

/** Certificate scroll for certifications: a parchment panel with rolled ends. */
function scroll(cx: number, cy: number, accent: string, dimmed: boolean): string {
  const op = dimmed ? 0.35 : 1;
  const x = cx - 26;
  const y = cy - 18;
  return (
    `<g opacity="${op}">` +
    `<rect x="${x}" y="${y}" width="52" height="36" rx="3" fill="${accent}" opacity="0.16" stroke="${accent}" stroke-width="2"/>` +
    `<rect x="${x - 4}" y="${y - 5}" width="60" height="6" rx="3" fill="${accent}"/>` +
    `<rect x="${x - 4}" y="${y + 35}" width="60" height="6" rx="3" fill="${accent}"/>` +
    `<rect x="${x + 8}" y="${y + 10}" width="36" height="2.5" fill="${accent}"/>` +
    `<rect x="${x + 8}" y="${y + 18}" width="28" height="2.5" fill="${accent}"/>` +
    `</g>`
  );
}

function drawItem(b: AssetBuilder, group: HonorGroupVM, item: HonorItemVM, y: number, fonts: FontSet): void {
  const isAchievement = group.kind === "achievement";
  const accent = isAchievement ? PALETTE.red : PALETTE.cyan;
  const emblemX = 54;
  const emblemY = y + ITEM_H / 2 - 6;
  if (isAchievement) b.raw(medal(emblemX, emblemY, accent, item.placeholder));
  else b.raw(scroll(emblemX, emblemY, accent, item.placeholder));

  const textX = 108;
  const titleFill = item.placeholder ? PALETTE.dim : PALETTE.paper;
  // The placeholder coming-soon text is bilingual; render it with the Japanese
  // face (which covers Latin too). Real titles keep the Montserrat heading style.
  const titleFont = item.placeholder ? fonts["shippori-mincho"] : fonts["montserrat-black"];
  // Placeholder text is centred on its emblem; real items start at the top of the row.
  let ty = item.placeholder ? emblemY + 6 : y + 26;
  for (const line of item.titleLines) {
    drawText(b, { text: line, font: titleFont, size: 18, x: textX, y: ty, fill: titleFill, informational: !item.placeholder, field: "honors", maxWidth: item.placeholder ? W - textX - 40 : 300 });
    ty += 22;
  }

  if (!item.placeholder) {
    drawText(b, { text: item.issuer, font: fonts["montserrat-light"], size: 14, x: textX, y: ty + 2, fill: PALETTE.dim, field: "honors.issuer" });
    if (item.date) {
      drawText(b, { text: item.date, font: fonts["jetbrains-mono"], size: 13, x: W - 40, y: y + 26, fill: PALETTE.cyan, anchor: "end", field: "honors.date" });
    }
    if (item.url) {
      b.raw(`<path d="M${W - 150} ${y + 44} h14 v14" fill="none" stroke="${PALETTE.cyan}" stroke-width="1.5"/>`);
      drawText(b, { text: "CREDENTIAL", font: fonts["jetbrains-mono"], size: 13, x: W - 130, y: y + 56, fill: PALETTE.cyan, field: "honors" });
    }
  }
  // Row separator.
  b.raw(`<rect x="40" y="${y + ITEM_H - 8}" width="${W - 80}" height="1" fill="${PALETTE.dim}" opacity="0.3"/>`);
}

export function renderHonorsCard(groups: HonorGroupVM[], fonts: FontSet): RenderedAsset {
  const H = totalHeight(groups);
  const b = new AssetBuilder({ id: idOf(HONORS_FILE), filename: HONORS_FILE, w: W, h: H, displayedWidth: W });
  b.background(PALETTE.ink);
  b.raw(cardChrome(W, H, PALETTE.red, PALETTE.dim));

  let y = TOP;
  for (const group of groups) {
    const accent = group.kind === "achievement" ? PALETTE.red : PALETTE.cyan;
    b.raw(`<rect x="32" y="${y + 4}" width="4" height="20" fill="${accent}"/>`);
    drawText(b, { text: group.heading, font: fonts["montserrat-black"], size: 18, x: 46, y: y + 21, fill: PALETTE.paper, field: "honors.heading" });
    y += HEADING_H;
    for (const item of group.items) {
      drawItem(b, group, item, y, fonts);
      y += ITEM_H;
    }
    y += GROUP_GAP;
  }

  return b.build();
}
