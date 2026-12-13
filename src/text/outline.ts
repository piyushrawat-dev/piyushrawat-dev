import opentype from "opentype.js";

export interface OutlineResult {
  /** SVG path data; the glyph outlines positioned per the layout. */
  path: string;
  width: number;
  height: number;
  /** Horizontal advance for horizontal text, or the column width for vertical. */
  advanceWidth: number;
}

export interface OutlineOptions {
  /** Lay out vertically (top-to-bottom) using the font's vertical glyph forms (Req 10.6). */
  vertical?: boolean;
  /** Profile_Config field, named in a missing-glyph error (Req 10.5). */
  field?: string;
  /** Decimal places for path data (determinism). */
  precision?: number;
}

/** Thrown when configured text uses a character the assigned font cannot draw (Req 10.5). */
export class MissingGlyphError extends Error {
  constructor(
    readonly char: string,
    readonly codePoint: string,
    readonly field?: string,
  ) {
    super(
      `Character ${JSON.stringify(char)} (${codePoint}) has no glyph in its Theme_Font` +
        (field ? ` (Profile_Config field "${field}")` : ""),
    );
    this.name = "MissingGlyphError";
  }
}

/**
 * Horizontal width of a run exactly as toOutline lays it out: the sum of each
 * character's own glyph advance, with no kerning or ligature substitution. Wrapping
 * and fit checks measure with this so they agree with the drawn outline to the
 * sub-pixel (Req 5.4, 10.7). A character without a glyph contributes 0 here;
 * toOutline reports it as a MissingGlyphError.
 */
export function runWidth(text: string, font: opentype.Font, size: number): number {
  const scale = size / font.unitsPerEm;
  let x = 0;
  for (const ch of text) {
    const gi = font.charToGlyphIndex(ch);
    if (gi === 0) continue;
    x += (font.glyphs.get(gi).advanceWidth ?? 0) * scale;
  }
  return x;
}

function codePointLabel(cp: number): string {
  return "U+" + cp.toString(16).toUpperCase().padStart(4, "0");
}

const vertCache = new WeakMap<opentype.Font, Map<number, number>>();

/**
 * Map of glyph index -> vertical-form glyph index for the font's `vert` feature.
 * Covers small kana, the long-vowel mark and punctuation (Req 10.6). Cached per font.
 */
export function verticalSubstitutions(font: opentype.Font): Map<number, number> {
  const cached = vertCache.get(font);
  if (cached) return cached;

  const map = new Map<number, number>();
  const gsub = (font.tables as { gsub?: { scripts?: Array<{ tag: string }> } }).gsub;
  const scripts = gsub?.scripts?.map((s) => s.tag) ?? [];
  const tags = [...new Set([...scripts, "DFLT"])];
  const substitution = font.substitution as unknown as {
    getSingle(feature: string, script?: string, language?: string): Array<{ sub: number; by: number }>;
  };

  for (const tag of tags) {
    try {
      for (const { sub, by } of substitution.getSingle("vert", tag)) {
        if (typeof sub === "number" && typeof by === "number") map.set(sub, by);
      }
    } catch {
      // The feature or script table is absent for this tag; ignore.
    }
  }

  vertCache.set(font, map);
  return map;
}

/**
 * Convert a string to SVG path data using the given font and size. Throws
 * MissingGlyphError on any character without a glyph. With `vertical`, glyphs are
 * stacked top-to-bottom and substituted with their vertical forms (Req 10.1, 10.5, 10.6).
 */
export function toOutline(
  text: string,
  font: opentype.Font,
  size: number,
  opts: OutlineOptions = {},
): OutlineResult {
  const precision = opts.precision ?? 2;
  const scale = size / font.unitsPerEm;
  const parts: string[] = [];

  if (opts.vertical) {
    const vmap = verticalSubstitutions(font);
    const em = size;
    let y = 0;
    for (const ch of text) {
      let gi = font.charToGlyphIndex(ch);
      if (gi === 0) {
        throw new MissingGlyphError(ch, codePointLabel(ch.codePointAt(0) ?? 0), opts.field);
      }
      const vi = vmap.get(gi);
      if (vi !== undefined) gi = vi;
      const glyph = font.glyphs.get(gi);
      const adv = (glyph.advanceWidth ?? font.unitsPerEm) * scale;
      const cx = (em - adv) / 2;
      parts.push(glyph.getPath(cx, y + font.ascender * scale, size).toPathData(precision));
      y += em;
    }
    return { path: parts.join(" "), width: em, height: y, advanceWidth: em };
  }

  let x = 0;
  for (const ch of text) {
    const gi = font.charToGlyphIndex(ch);
    if (gi === 0) {
      throw new MissingGlyphError(ch, codePointLabel(ch.codePointAt(0) ?? 0), opts.field);
    }
    const glyph = font.glyphs.get(gi);
    parts.push(glyph.getPath(x, 0, size).toPathData(precision));
    x += (glyph.advanceWidth ?? 0) * scale;
  }

  const height = (font.ascender - font.descender) * scale;
  return { path: parts.join(" "), width: x, height, advanceWidth: x };
}
