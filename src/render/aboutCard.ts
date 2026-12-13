// About_Card: the Portrait_Slot (a circular red-sun frame holding either the
// configured portrait image, cropped to a circle, or the Placeholder_Portrait
// ronin-and-red-sun emblem) beside the display name, roles, education and
// location (Req 4.1, 4.2, 4.3).

import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import { AssetBuilder, PALETTE, type RenderedAsset } from "./svg";
import { cardChrome, drawText } from "./draw";
import { ABOUT_FILE, idOf } from "./filenames";

const W = 840;
const MIN_H = 264;
const CX = 140;
const R = 86;
const TEXT_X = 266;
const ROLE_PITCH = 22;
const TEXT_MAX_W = W - 40 - TEXT_X;

/** The ronin-silhouette-in-front-of-a-red-sun emblem drawn when no portrait is set. */
function placeholderPortrait(CY: number): string {
  return (
    `<circle cx="${CX}" cy="${CY}" r="72" fill="#7A1C24"/>` +
    `<circle cx="${CX}" cy="${CY}" r="58" fill="${PALETTE.red}"/>` +
    // Ronin bust (clipped to the outer sun disc so the shoulders end on its rim): shoulders, head and a conical kasa hat, in near-black ink.
    `<clipPath id="aboutSun"><circle cx="${CX}" cy="${CY}" r="72"/></clipPath><g clip-path="url(#aboutSun)">` +
    `<path d="M${CX - 62} ${CY + 70} C${CX - 54} ${CY + 24} ${CX - 28} ${CY + 14} ${CX} ${CY + 14} ` +
    `C${CX + 28} ${CY + 14} ${CX + 54} ${CY + 24} ${CX + 62} ${CY + 70} Z" fill="${PALETTE.ink}"/>` +
    `<circle cx="${CX}" cy="${CY - 6}" r="19" fill="${PALETTE.ink}"/>` +
    `<path d="M${CX - 40} ${CY - 20} L${CX} ${CY - 54} L${CX + 40} ${CY - 20} Z" fill="${PALETTE.ink}"/>` +
    `<rect x="${CX - 44} " y="${CY - 22}" width="88" height="6" fill="${PALETTE.ink}"/></g>`
  );
}

export interface AboutRenderOptions {
  /** data: URI for a configured portrait image; when absent the placeholder is drawn. */
  portraitDataUri?: string;
}

export function renderAboutCard(vm: ViewModel, fonts: FontSet, opts: AboutRenderOptions = {}): RenderedAsset {
  const { card } = vm.about;
  // One role per line, so the card height follows the number of roles.
  const rolesTop = 142;
  const rolesBottom = rolesTop + (card.roles.length - 1) * ROLE_PITCH;
  const eduY = rolesBottom + 28;
  const locY = eduY + 28;
  const H = Math.max(MIN_H, locY + 44);
  const CY = H / 2;
  const b = new AssetBuilder({ id: idOf(ABOUT_FILE), filename: ABOUT_FILE, w: W, h: H, displayedWidth: W });
  b.background(PALETTE.ink);
  b.raw(cardChrome(W, H, PALETTE.red, PALETTE.dim));


  // Portrait_Slot: a red-sun ring framing the portrait or the placeholder emblem.
  b.raw(`<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${PALETTE.red}" stroke-width="3"/>`);
  if (card.portrait.kind === "image" && opts.portraitDataUri) {
    b.raw(
      `<clipPath id="aboutPortrait"><circle cx="${CX}" cy="${CY}" r="${R - 6}"/></clipPath>` +
        `<image x="${CX - R + 6}" y="${CY - R + 6}" width="${(R - 6) * 2}" height="${(R - 6) * 2}" ` +
        `preserveAspectRatio="xMidYMid slice" clip-path="url(#aboutPortrait)" href="${opts.portraitDataUri}"/>`,
    );
  } else {
    b.raw(placeholderPortrait(CY));
  }

  // Display name: the hero's Zen Dots face, paper-white first name and pink surname,
  // with a small red mono eyebrow above and a short katana stroke below.
  const nameX = TEXT_X;
  const nameSize = 34;
  const nameY = 100;
  drawText(b, { text: "DEVELOPER", font: fonts["jetbrains-mono"], size: 12, x: nameX, y: 62, fill: PALETTE.red, field: "about.eyebrow", maxWidth: TEXT_MAX_W });
  const firstW = drawText(b, { text: vm.identity.firstName, font: fonts["hero-display"], size: nameSize, x: nameX, y: nameY, fill: PALETTE.paper, field: "identity.firstName", maxWidth: TEXT_MAX_W });
  drawText(b, { text: vm.identity.surname, font: fonts["hero-display"], size: nameSize, x: nameX + firstW + 14, y: nameY, fill: PALETTE.pink, field: "identity.surname", maxWidth: TEXT_MAX_W - firstW - 14 });
  b.raw(`<path d="M${nameX + 3} 114 H${nameX + 59}" fill="none" stroke="${PALETTE.pink}" stroke-width="6" stroke-linecap="round" opacity="0.28"/>`);
  b.raw(`<path d="M${nameX + 3} 114 H${nameX + 59}" fill="none" stroke="${PALETTE.paper}" stroke-width="2" stroke-linecap="round"/>`);
  // Roles, education and location.
  card.roles.forEach((role, i) => {
    drawText(b, { text: role, font: fonts["jetbrains-mono"], size: 15, x: nameX, y: rolesTop + i * ROLE_PITCH, fill: PALETTE.cyan, field: `identity.roles[${i}]`, maxWidth: TEXT_MAX_W });
  });
  drawText(b, { text: card.education, font: fonts["montserrat-light"], size: 17, x: nameX, y: eduY, fill: PALETTE.paper, field: "identity.education", maxWidth: TEXT_MAX_W });

  // Location with a classic teardrop map pin (Material "place" glyph, 24-unit box) scaled to 18px tall.
  const PIN_SCALE = 0.9;
  b.raw(
    `<path transform="translate(${nameX - 5 * PIN_SCALE} ${locY - 6 - 12 * PIN_SCALE}) scale(${PIN_SCALE})" fill="${PALETTE.red}" fill-rule="evenodd" ` +
      `d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z"/>`,
  );
  drawText(b, { text: card.location, font: fonts["montserrat-light"], size: 16, x: nameX + 22, y: locY, fill: PALETTE.dim, field: "identity.location", maxWidth: TEXT_MAX_W - 22 });
  return b.build();
}
