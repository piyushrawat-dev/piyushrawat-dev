// Drawing helpers shared by the asset renderers: positioned outline text (which
// also records a TextNode for legibility validation), a deterministic RNG for
// placing decorative elements without leaking randomness into the output, and a
// rounding helper that keeps coordinates stable across runs (Req 13.5).

import type opentype from "opentype.js";
import { runWidth, toOutline } from "../text/outline";
import type { AssetBuilder } from "./svg";

/** Round to 2 decimals so repeated generation stays byte-identical. */
export function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Thrown when configured text does not fit its Layout_Box (Req 10.7). */
export class LayoutOverflowError extends Error {
  constructor(
    readonly field: string,
    readonly overflowPx: number,
  ) {
    super(`Text for Profile_Config field "${field}" overflows its Layout_Box by ${overflowPx}px`);
    this.name = "LayoutOverflowError";
  }
}

export type Anchor = "start" | "middle" | "end";

export interface DrawTextOptions {
  text: string;
  font: opentype.Font;
  size: number;
  /** Reference x. For horizontal text this is the anchor point; for vertical, the column centre. */
  x: number;
  /** Baseline y for horizontal text, or the top of the column for vertical text. */
  y: number;
  fill: string;
  anchor?: Anchor;
  vertical?: boolean;
  /** False for decorative accents so they are exempt from legibility checks (Req 11). */
  informational?: boolean;
  /** Profile_Config field name, surfaced in a missing-glyph error (Req 10.5). */
  field?: string;
  /**
   * Layout_Box width in px. When set, text wider than this stops the build with a
   * LayoutOverflowError naming the field and the overflow in pixels (Req 10.7).
   */
  maxWidth?: number;
  /** Optional class, wrapping the outline so CSS can animate it. */
  className?: string;
}

/**
 * Emit one run of outline text at a position and record it as a text node.
 * Returns the laid-out width so callers can place adjacent content.
 */
export function drawText(b: AssetBuilder, o: DrawTextOptions): number {
  const out = toOutline(o.text, o.font, o.size, { vertical: o.vertical, field: o.field });
  if (o.maxWidth !== undefined && !o.vertical && out.width > o.maxWidth) {
    throw new LayoutOverflowError(o.field ?? o.text, Math.ceil(out.width - o.maxWidth));
  }
  const anchor = o.anchor ?? "start";
  let tx = o.x;
  if (!o.vertical) {
    if (anchor === "middle") tx = o.x - out.width / 2;
    else if (anchor === "end") tx = o.x - out.width;
  } else {
    // Vertical runs are centred on x by the glyph layout's own column width.
    tx = o.x - out.advanceWidth / 2;
  }
  b.text({
    content: o.text,
    d: out.path,
    fill: o.fill,
    fontPx: o.size,
    informational: o.informational,
    box: o.vertical
      ? { x: round(tx), y: round(o.y), w: o.size, h: round(out.height) }
      : { x: round(tx), y: round(o.y - o.font.ascender * (o.size / o.font.unitsPerEm)), w: round(out.width), h: round(out.height) },
    transform: `translate(${round(tx)} ${round(o.y)})`,
    className: o.className,
  });
  return out.width;
}

/** Advance width of a single text run without drawing it (layout only). */
export function textWidth(text: string, font: opentype.Font, size: number): number {
  return runWidth(text, font, size);
}

/**
 * Small deterministic PRNG (mulberry32). Seeded per asset so decorative placement
 * is varied but reproducible, keeping generation byte-identical (Req 13.5).
 */
export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max) from the RNG, rounded for determinism. */
export function rand(rng: () => number, min: number, max: number): number {
  return round(min + rng() * (max - min));
}

/**
 * Decorative chrome for an opaque card: a thin inset border and four corner ticks
 * in the given accent, plus a faint top keyline. Shapes only (no informational text).
 */
export function cardChrome(w: number, h: number, accent: string, dim: string): string {
  const m = 10;
  const t = 16;
  return (
    `<rect x="${m}" y="${m}" width="${round(w - 2 * m)}" height="${round(h - 2 * m)}" fill="none" stroke="${dim}" stroke-width="1" opacity="0.5"/>` +
    `<path d="M${m} ${m + t} V${m} H${m + t}" fill="none" stroke="${accent}" stroke-width="2"/>` +
    `<path d="M${round(w - m - t)} ${m} H${round(w - m)} V${m + t}" fill="none" stroke="${accent}" stroke-width="2"/>` +
    `<path d="M${m} ${round(h - m - t)} V${round(h - m)} H${m + t}" fill="none" stroke="${accent}" stroke-width="2"/>` +
    `<path d="M${round(w - m - t)} ${round(h - m)} H${round(w - m)} V${round(h - m - t)}" fill="none" stroke="${accent}" stroke-width="2"/>`
  );
}

