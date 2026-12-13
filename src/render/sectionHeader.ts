// Section_Header: a Daiji numeral, a red brush stroke carrying the English title,
// a thin rule and the Japanese title, on a TRANSPARENT background so it reads on
// either GitHub theme. Informational text uses Accent_Red, which clears >=3:1
// against both #FFFFFF and #0D1117 (Req 1.5, 1.6, 11.2, 11.3).

import type { FontSet } from "../text/fonts";
import type { SectionId } from "../config/schema";
import type { SectionNumeral } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { drawText, round, textWidth } from "./draw";
import { sectionFile, idOf } from "./filenames";
import { sprig } from "./sakura";

const W = 840;
const H = 112;

/** English and Japanese titles for each section (the Japanese is a decorative accent). */
export const SECTION_TITLES: Record<SectionId, { en: string; jp: string }> = {
  about: { en: "ABOUT", jp: "自己" },
  works: { en: "WORKS", jp: "作品" },
  arsenal: { en: "ARSENAL", jp: "武器" },
  honors: { en: "HONORS", jp: "栄誉" },
  "battle-log": { en: "BATTLE LOG", jp: "戦績" },
};


/** A rough, tapered horizontal brush stroke as an SVG path. */
function brushStroke(x: number, y: number, w: number, h: number, fill: string): string {
  const x2 = round(x + w);
  const yTop = round(y);
  const yBot = round(y + h);
  const d =
    `M${round(x)} ${round(y + h * 0.5)}` +
    `C${round(x + w * 0.1)} ${yTop} ${round(x + w * 0.35)} ${yTop} ${round(x + w * 0.5)} ${round(y + h * 0.35)}` +
    `S${round(x + w * 0.85)} ${yBot} ${x2} ${round(y + h * 0.5)}` +
    `C${round(x + w * 0.85)} ${round(y + h * 0.9)} ${round(x + w * 0.4)} ${yBot} ${round(x + w * 0.1)} ${round(y + h * 0.7)}Z`;
  return `<path d="${d}" fill="${fill}" opacity="0.9"/>`;
}

export function renderSectionHeader(section: SectionNumeral, fonts: FontSet): RenderedAsset {
  const file = sectionFile(section.id);
  const titles = SECTION_TITLES[section.id];
  const b = new AssetBuilder({
    id: idOf(file),
    filename: file,
    w: W,
    h: H,
    displayedWidth: W,
    isSectionHeader: true,
  });

  // Daiji numeral inside a thin red bracket.
  b.raw(
    `<path d="M26 20 H18 V92 H26" fill="none" stroke="${PALETTE.red}" stroke-width="2"/>` +
      `<path d="M92 20 H100 V92 H92" fill="none" stroke="${PALETTE.red}" stroke-width="2"/>`,
  );
  drawText(b, { text: section.numeral, font: fonts["shippori-mincho"], size: 52, x: 59, y: 76, fill: PALETTE.red, anchor: "middle", field: "section" });

  // English title in red, with a red brush stroke beneath it.
  const titleSize = 40;
  const titleX = 128;
  drawText(b, { text: titles.en, font: fonts["montserrat-black"], size: titleSize, x: titleX, y: 60, fill: PALETTE.red });
  const titleW = textWidth(titles.en, fonts["montserrat-black"], titleSize);
  b.raw(brushStroke(titleX - 4, 68, Math.min(titleW + 16, W - titleX - 40), 16, PALETTE.red));

  // Thin rule and the Japanese accent title.
  const ruleW = Math.min(titleW + 16, 520);
  b.raw(`<rect x="${titleX}" y="92" width="${round(ruleW)}" height="1.5" fill="${PALETTE.dim}"/>`);
  drawText(b, {
    text: titles.jp,
    font: fonts["shippori-mincho"],
    size: 18,
    x: round(titleX + ruleW + 14),
    y: 94,
    fill: PALETTE.dim,
    informational: false,
    field: "section",
  });

  // One small sprig in the right-hand margin (Req 16.4); position is shared, variation is tiny.
  b.useSakura();
  b.raw(sprig(Object.keys(SECTION_TITLES).indexOf(section.id), W, H));
  return b.build();
}

