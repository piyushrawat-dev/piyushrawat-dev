// Project_Link_Button: a themed "Code" or "Live" button shown directly under one
// Project_Card. Like the contact Link_Buttons it carries no href (the asset stays
// self-contained); the README wraps each image in the actual <a>. Two buttons sit
// under a card in 24.5% slots (together the card's 49%). Each asset has a transparent
// canvas with a small pill drawn inside its slot: Code hugs the slot's right edge and
// Live its left edge, so the pair reads as one centred chip row. With no live URL the
// Code asset is a 49% slot with the pill centred.
import type { FontSet } from "../text/fonts";
import type { ProjectCardData } from "../model/index";
import { AssetBuilder, PALETTE, REFERENCE_WIDTH, type RenderedAsset } from "./svg";
import { drawText, round, textWidth } from "./draw";
import { projectButtonFile, idOf, type ProjectButtonKind } from "./filenames";

const SLOT_W = 206; // viewBox width matching the 24.5% README slot (~1 unit = 1 CSS px)
const H = 44;
const PILL_W = 92;
const PILL_H = 28;
const PILL_MARGIN = 4; // pill inset from the slot edge facing the other pill => 8px gap
const LABEL_SIZE = 12.5;
const GLYPH_W = 11;
const GAP = 6;
function glyph(kind: ProjectButtonKind, x: number, cy: number, accent: string): string {
  const stroke = `fill="none" stroke="${accent}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;
  if (kind === "code") {
    // "</>" drawn as strokes.
    return (
      `<path d="M${round(x + 3.5)} ${cy - 3.5} L${x} ${cy} L${round(x + 3.5)} ${cy + 3.5} M${round(x + 7.5)} ${cy - 3.5} L${x + 11} ${cy} L${round(x + 7.5)} ${cy + 3.5}" ${stroke}/>`
    );
  }
  // Up-right arrow.
  return `<path d="M${x + 1.5} ${cy + 4} L${x + 9.5} ${cy - 4} M${x + 4} ${cy - 4} H${x + 9.5} V${cy + 1.5}" ${stroke}/>`;
}export function projectButtonAlt(project: ProjectCardData, kind: ProjectButtonKind): string {
  return kind === "code" ? `Code for ${project.title}` : `Live demo of ${project.title}`;
}

/** Percentage of the content width the button image is displayed at. */
export function projectButtonWidthPct(project: ProjectCardData, kind: ProjectButtonKind): number {
  return kind === "code" && !project.liveUrl ? 49 : 24.5;
}

export function renderProjectButton(project: ProjectCardData, kind: ProjectButtonKind, fonts: FontSet): RenderedAsset {
  const file = projectButtonFile(project.index, kind);
  const wide = projectButtonWidthPct(project, kind) === 49;
  const W = wide ? SLOT_W * 2 : SLOT_W;
  const displayedWidth = Math.floor((REFERENCE_WIDTH * (wide ? 49 : 24.5)) / 100);
  const accent = kind === "code" ? PALETTE.cyan : PALETTE.red;
  const label = kind === "code" ? "Code" : "Live";
  const b = new AssetBuilder({ id: idOf(file), filename: file, w: W, h: H, displayedWidth });
  // Transparent canvas: only the pill is painted, and the text is judged against its fill.
  b.pill(PALETTE.ink, accent);
  // Code sits against the right edge of its slot, Live against the left, so the pair is centred under the card.
  const px = wide ? (W - PILL_W) / 2 : kind === "code" ? W - PILL_MARGIN - PILL_W : PILL_MARGIN;
  const py = (H - PILL_H) / 2;
  b.raw(`<rect x="${px + 0.5}" y="${py + 0.5}" width="${PILL_W - 1}" height="${PILL_H - 1}" rx="${PILL_H / 2 - 0.5}" fill="${PALETTE.ink}" stroke="${accent}" stroke-width="1"/>`);
  const font = fonts["montserrat-light"];
  const tw = textWidth(label, font, LABEL_SIZE);
  const total = GLYPH_W + GAP + tw;
  const x0 = round(px + (PILL_W - total) / 2);
  const cy = H / 2;
  b.raw(glyph(kind, x0, cy, accent));
  drawText(b, {
    text: label,
    font,
    size: LABEL_SIZE,
    x: round(x0 + GLYPH_W + GAP),
    y: round(cy + LABEL_SIZE * 0.36),
    fill: PALETTE.paper,
    maxWidth: PILL_W - 16 - GLYPH_W - GAP,
  });
  return b.build();
}/** Every button under one card: Code always, Live when the project has a live URL. */
export function renderProjectButtons(project: ProjectCardData, fonts: FontSet): RenderedAsset[] {
  const out = [renderProjectButton(project, "code", fonts)];
  if (project.liveUrl) out.push(renderProjectButton(project, "live", fonts));
  return out;
}

