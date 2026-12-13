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
  const rolesBottom = 128 + (card.roles.length - 1) * ROLE_PITCH;
  const eduY = rolesBottom + 36;
  const locY = eduY + 36;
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

  // Display name: heavy first name, light surname.
  const nameX = TEXT_X;
  const nameSize = 44;
  const firstW = drawText(b, { text: vm.identity.firstName, font: fonts["montserrat-black"], size: nameSize, x: nameX, y: 92, fill: PALETTE.paper, field: "identity.firstName", maxWidth: TEXT_MAX_W });
  drawText(b, { text: vm.identity.surname, font: fonts["montserrat-light"], size: nameSize, x: nameX + firstW + 14, y: 92, fill: PALETTE.paper, field: "identity.surname", maxWidth: TEXT_MAX_W - firstW - 14 });

  // Roles, education and location.
  card.roles.forEach((role, i) => {
    drawText(b, { text: role, font: fonts["jetbrains-mono"], size: 15, x: nameX, y: 128 + i * ROLE_PITCH, fill: PALETTE.cyan, field: `identity.roles[${i}]`, maxWidth: TEXT_MAX_W });
  });
  drawText(b, { text: card.education, font: fonts["montserrat-light"], size: 17, x: nameX, y: eduY, fill: PALETTE.paper, field: "identity.education", maxWidth: TEXT_MAX_W });

  // Location with a small pin marker.
  b.raw(
    `<path d="M${nameX + 6} ${locY - 10} a7 7 0 1 1 -0.1 0 Z" fill="none" stroke="${PALETTE.dim}" stroke-width="2"/>` +
      `<circle cx="${nameX + 6}" cy="${locY - 6}" r="7" fill="none" stroke="${PALETTE.dim}" stroke-width="2"/>` +
      `<path d="M${nameX + 6} ${locY + 1} l5 8 l-10 0 Z" fill="${PALETTE.dim}"/>`,
  );
  drawText(b, { text: card.location, font: fonts["montserrat-light"], size: 16, x: nameX + 24, y: locY, fill: PALETTE.dim, field: "identity.location", maxWidth: TEXT_MAX_W - 24 });

  return b.build();
}
