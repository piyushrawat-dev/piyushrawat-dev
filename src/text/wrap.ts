import opentype from "opentype.js";
import { runWidth } from "./outline";

export interface Box {
  w: number;
  h: number;
}

export interface FitResult {
  ok: boolean;
  overflowPx: number;
}

/** Measured width of a single line at the given size, identical to the drawn outline's width. */
export function measureWidth(text: string, font: opentype.Font, size: number): number {
  return runWidth(text, font, size);
}

/**
 * Greedy word wrap at word boundaries into at most `maxLines` lines (Req 5.4, 15.8).
 *
 * Words are never dropped, reordered or split: concatenating the lines' words in
 * order reproduces the input word sequence. Each line's width stays within
 * `maxWidth` except a line holding a single word wider than `maxWidth`. If the
 * text needs more than `maxLines` lines, the overflow is packed onto the last
 * line (its fit is then enforced separately by `fitsBox`, Req 10.7).
 */
export function wrapWords(
  text: string,
  font: opentype.Font,
  size: number,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (current === "") {
      current = word;
      continue;
    }
    const candidate = `${current} ${word}`;
    if (measureWidth(candidate, font, size) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current !== "") lines.push(current);

  if (lines.length > maxLines) {
    const head = lines.slice(0, maxLines - 1);
    const tail = lines.slice(maxLines - 1).join(" ");
    return [...head, tail];
  }
  return lines;
}

/** Whether single-line text fits a box, and by how many pixels it overflows (Req 10.7). */
export function fitsBox(text: string, font: opentype.Font, size: number, box: Box): FitResult {
  const width = measureWidth(text, font, size);
  const overflowW = Math.max(0, width - box.w);
  const overflowH = Math.max(0, size - box.h);
  const overflowPx = Math.max(overflowW, overflowH);
  return { ok: overflowPx === 0, overflowPx };
}
