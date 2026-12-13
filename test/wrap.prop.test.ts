import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { wrapWords, measureWidth } from "../src/text/wrap";
import { fonts } from "./fixtures";

const FONT = fonts()["jetbrains-mono"];

const WORD_POOL = ["a", "bb", "ccc", "lorem", "ipsum", "dolor", "sit", "amet", "supercalifragilistic"];

/** Unbounded greedy wrap, used only to precondition on inputs that fit maxLines. */
function naturalWrap(words: string[], size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (current === "") {
      current = w;
      continue;
    }
    const cand = `${current} ${w}`;
    if (measureWidth(cand, FONT, size) <= maxWidth) current = cand;
    else {
      lines.push(current);
      current = w;
    }
  }
  if (current !== "") lines.push(current);
  return lines;
}

describe("Property 6: word wrapping preserves words and bounds lines", () => {
  it("keeps <= maxLines, preserves word order, and bounds line width except a lone long word", () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom(...WORD_POOL), { minLength: 1, maxLength: 8 }),
        fc.integer({ min: 12, max: 20 }),
        fc.integer({ min: 120, max: 500 }),
        fc.constantFrom(2, 3),
        (words, size, maxWidth, maxLines) => {
          fc.pre(naturalWrap(words, size, maxWidth).length <= maxLines);

          const text = words.join(" ");
          const lines = wrapWords(text, FONT, size, maxWidth, maxLines);

          expect(lines.length).toBeLessThanOrEqual(maxLines);

          // Word sequence preserved: no word dropped, reordered or split.
          const outWords = lines.join(" ").split(/\s+/).filter(Boolean);
          expect(outWords).toEqual(words);

          // Each line within maxWidth except a line holding a single over-wide word.
          for (const line of lines) {
            if (measureWidth(line, FONT, size) > maxWidth) {
              expect(line.split(" ").length).toBe(1);
            }
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
