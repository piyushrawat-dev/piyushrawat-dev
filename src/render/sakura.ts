// Sakura motif: the hero banner's cherry-blossom branch and falling flowers, 
// kept light on purpose: the full branch lives in the hero, a small echo in the
// footer, and each section header carries one short two-blossom sprig. Cards carry none (Req 16). Shapes are defined once
// in a <defs> block and instanced with <use>. Output depends only on the arguments,
// never on randomness (Req 13.5).
import { PALETTE } from "./svg";
import { round } from "./draw";
/** Branch colour used in the hero and footer. */
export const BARK = "#5A3A32";
/** Shared definitions (blossom, falling flower), emitted once per asset by AssetBuilder.useSakura(). */
export function sakuraDefs(): string {
  const petals = (rx: number, ry: number, cy: number) =>
    [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="${cy}" rx="${rx}" ry="${ry}" fill="${PALETTE.pink}" transform="rotate(${a})"/>`).join("");
  return (
    `<defs>` +
    `<g id="sb">${petals(3.4, 6, -6)}<circle r="1.8" fill="${PALETTE.paper}"/></g>` +
    `<g id="sf">${petals(3, 5.5, -5)}</g>` +
    `</defs>`
  );
}
function tf(x: number, y: number, scale: number, rot: number): string {
  const parts = [`translate(${round(x)} ${round(y)})`];
  if (rot) parts.push(`rotate(${round(rot)})`);
  if (scale !== 1) parts.push(`scale(${round(scale)})`);
  return parts.join(" ");
}
/** A five-petal blossom with a pale centre. */
export function blossom(x: number, y: number, scale = 1, rot = 0): string {
  return `<use href="#sb" transform="${tf(x, y, scale, rot)}"/>`;
}
/** A falling five-petal flower as drawn in the hero; `cls` carries the animation (e.g. "pt pt0"). */
export function flowerFall(x: number, y: number, cls: string): string {
  return `<g transform="translate(${round(x)} ${round(y)})"><g class="${cls}"><use href="#sf"/></g></g>`;
}
/** The hero's branch silhouette and blossom anchors, growing from the origin. */
const BRANCH_D = "M-6 8C60 26 110 18 168 54M60 24C72 10 96 8 110 2M120 30C132 18 150 20 166 16";
const ANCHORS: Array<[number, number]> = [[44, 18], [96, 8], [150, 20], [118, 2], [70, 30]];
export interface BranchOptions {
  /** Root of the branch (where it grows from). */
  x: number;
  y: number;
  scale?: number;
  /** Mirror horizontally, so the branch grows toward -x. */
  flip?: boolean;
  /** Number of blossoms (1..5); the hero uses all five. */
  blossoms?: number;
  bark?: string;
}
/** The hero's blossoming branch: bark strokes plus blossoms on its anchors. */
export function branch(o: BranchOptions): string {
  const scale = round(o.scale ?? 1);
  const n = Math.max(1, Math.min(o.blossoms ?? ANCHORS.length, ANCHORS.length));
  let body = `<path d="${BRANCH_D}" fill="none" stroke="${o.bark ?? BARK}" stroke-width="3" stroke-linecap="round"/>`;
  for (let i = 0; i < n; i += 1) body += blossom(ANCHORS[i][0], ANCHORS[i][1]);
  return `<g transform="translate(${round(o.x)} ${round(o.y)}) scale(${o.flip ? -scale : scale} ${scale})">${body}</g>`;
}

/** A single static loose petal (the falling-flower shape, no animation). */
export function loosePetal(x: number, y: number, scale = 1, rot = 0): string {
  return `<use href="#sf" transform="${tf(x, y, scale, rot)}"/>`;
}

/**
 * The section-header sprig: a short slender twig entering from the right edge with
 * two blossoms (one larger, one smaller) and one loose petal. Same anchor and scale
 * for every header; `variant` only nudges twig angle and blossom positions by a few px.
 */
export function sprig(variant: number, w: number, h: number): string {
  const v = ((variant % 5) + 5) % 5;
  const dy = [0, 4, -3, 3, -2][v];
  const dx = [0, 3, -2, 2, -3][v];
  const cy = h / 2 + 2 + dy;
  const tipX = w - 112 + dx;
  const tipY = cy - 12;
  const midX = w - 56 + dx;
  const midY = cy + 4;
  const twig =
    `<path d="M${round(w + 2)} ${round(cy + 2)}Q${round(w - 40)} ${round(cy + 8)} ${round(tipX)} ${round(tipY)}` +
    `M${round(w - 38)} ${round(cy + 6)}Q${round(w - 48)} ${round(cy + 12)} ${round(midX)} ${round(midY + 6)}" ` +
    `fill="none" stroke="${BARK}" stroke-width="2" stroke-linecap="round"/>`;
  return (
    twig +
    blossom(tipX, tipY, 0.8, 18 * v) +
    blossom(midX, midY + 6, 0.55, -24 * v) +
    loosePetal(tipX + 30 + dx, cy + 30, 0.45, 40 + 15 * v)
  );
}