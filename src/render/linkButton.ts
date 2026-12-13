// Link_Button: a themed button asset per contact link - email (mailto), LinkedIn
// and the optional portfolio. The asset carries no href (it stays self-contained);
// the README wraps each button image in the actual <a> (Req 3.5, 3.6, 3.7, 3.8).

import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { drawText } from "./draw";
import { getIconPath, iconArtwork } from "./icons";
import { linkFile, idOf, type LinkKind } from "./filenames";

const W = 264;
const H = 64;

export interface LinkButtonSpec {
  kind: LinkKind;
  filename: string;
  href: string;
  label: string;
  accent: string;
}

/** The contact buttons to render and link, in display order (portfolio only when set). */
export function linkButtonSpecs(vm: ViewModel): LinkButtonSpec[] {
  const specs: LinkButtonSpec[] = [
    { kind: "email", filename: linkFile("email"), href: vm.links.mailto, label: "EMAIL", accent: PALETTE.red },
    { kind: "linkedin", filename: linkFile("linkedin"), href: vm.links.linkedin, label: "LINKEDIN", accent: PALETTE.cyan },
  ];
  if (vm.links.portfolio) {
    specs.push({ kind: "portfolio", filename: linkFile("portfolio"), href: vm.links.portfolio, label: "PORTFOLIO", accent: PALETTE.pink });
  }
  return specs;
}

function glyph(kind: LinkKind, accent: string): string {
  if (kind === "email") {
    return (
      `<rect x="20" y="22" width="30" height="20" rx="3" fill="none" stroke="${accent}" stroke-width="2"/>` +
      `<path d="M20 24 L35 34 L50 24" fill="none" stroke="${accent}" stroke-width="2"/>`
    );
  }
  if (kind === "linkedin") {
    const path = getIconPath("linkedin");
    if (path) return iconArtwork(path, accent, 24, 20, 20);
    return `<rect x="20" y="20" width="24" height="24" rx="3" fill="${accent}"/>`;
  }
  // portfolio: a simple globe.
  return (
    `<circle cx="35" cy="32" r="14" fill="none" stroke="${accent}" stroke-width="2"/>` +
    `<path d="M21 32 H49 M35 18 C27 24 27 40 35 46 C43 40 43 24 35 18" fill="none" stroke="${accent}" stroke-width="2"/>`
  );
}

export function renderLinkButton(spec: LinkButtonSpec, fonts: FontSet): RenderedAsset {
  const b = new AssetBuilder({ id: idOf(spec.filename), filename: spec.filename, w: W, h: H, displayedWidth: W });
  b.background(PALETTE.ink);
  b.raw(`<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="10" fill="none" stroke="${spec.accent}" stroke-width="2"/>`);
  b.raw(glyph(spec.kind, spec.accent));
  drawText(b, { text: spec.label, font: fonts["montserrat-black"], size: 20, x: 66, y: 40, fill: PALETTE.paper });
  return b.build();
}

/** Render every contact button for the profile, in display order. */
export function renderLinkButtons(vm: ViewModel, fonts: FontSet): RenderedAsset[] {
  return linkButtonSpecs(vm).map((spec) => renderLinkButton(spec, fonts));
}
