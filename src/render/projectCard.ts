// Project_Card: a Daiji numeral seal, the title, the Japanese subtitle accent,
// the description wrapped to at most 3 lines (wrap owned by the view model), and
// the technology pills (Req 5.3, 5.4).

import type { FontSet } from "../text/fonts";
import type { ProjectCardData } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { cardChrome, drawText, round, textWidth } from "./draw";
import { projectFile, idOf } from "./filenames";

const W = 400;
const H = 300;

export function renderProjectCard(project: ProjectCardData, fonts: FontSet): RenderedAsset {
  const file = projectFile(project.index);
  const field = `projects[${project.index}]`;
  const b = new AssetBuilder({ id: idOf(file), filename: file, w: W, h: H, displayedWidth: W });
  b.background(PALETTE.ink);
  b.raw(cardChrome(W, H, PALETTE.cyan, PALETTE.dim));

  // Daiji numeral seal (paper glyph on a red stamp).
  b.raw(`<rect x="24" y="26" width="46" height="46" rx="6" fill="${PALETTE.red}"/>`);
  drawText(b, { text: project.numeral, font: fonts["shippori-mincho"], size: 28, x: 47, y: 61, fill: PALETTE.paper, anchor: "middle", field: `${field}.numeral` });

  // Title and Japanese subtitle accent.
  drawText(b, { text: project.title, font: fonts["montserrat-black"], size: 24, x: 84, y: 48, fill: PALETTE.paper, field: `${field}.title`, maxWidth: W - 84 - 24 });
  drawText(b, { text: project.subtitle, font: fonts["shippori-mincho"], size: 15, x: 84, y: 70, fill: PALETTE.dim, informational: false, field: `${field}.subtitle`, maxWidth: W - 84 - 24 });

  // Description, pre-wrapped to <=3 lines by the view model.
  let y = 112;
  for (const line of project.descriptionLines) {
    drawText(b, { text: line, font: fonts["montserrat-light"], size: 15, x: 24, y, fill: PALETTE.paper, field: `${field}.description`, maxWidth: 360 });
    y += 22;
  }

  // Technology pills.
  b.raw(`<rect x="24" y="196" width="${W - 48}" height="1" fill="${PALETTE.dim}" opacity="0.5"/>`);
  let px = 24;
  let py = 224;
  const pillSize = 13;
  for (const tech of project.tech) {
    const tw = textWidth(tech, fonts["jetbrains-mono"], pillSize);
    const pw = round(tw + 22);
    if (px + pw > W - 24) {
      px = 24;
      py += 34;
    }
    b.raw(`<rect x="${px}" y="${py - 18}" width="${pw}" height="26" rx="13" fill="${PALETTE.cyan}" opacity="0.12" stroke="${PALETTE.cyan}" stroke-width="1"/>`);
    drawText(b, { text: tech, font: fonts["jetbrains-mono"], size: pillSize, x: round(px + 11), y: py, fill: PALETTE.cyan, field: `${field}.tech`, maxWidth: W - 48 - 22 });
    px += pw + 10;
  }

  return b.build();
}
