import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { escapeHtmlAttr, escapeMarkdown } from "../src/escape";

// Decode HTML entities (reverse of the attribute escaper). &amp; decoded last.
function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

// Reverse of the Markdown escaper: undo backslash escapes, then decode entities.
function decodeMarkdown(s: string): string {
  const unescaped = s.replace(/\\([\\`*_{}\[\]()#+\-.!|~])/g, "$1");
  return unescaped.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

describe("Property 13: configured text is escaped and cannot inject markup", () => {
  it("round-trips through HTML-attribute and Markdown escaping with no extra markup", () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const attr = escapeHtmlAttr(s);
        // Cannot break out of a double-quoted attribute or open an element.
        expect(attr.includes('"')).toBe(false);
        expect(attr.includes("<")).toBe(false);
        expect(attr.includes(">")).toBe(false);
        expect(decodeEntities(attr)).toBe(s);

        const md = escapeMarkdown(s);
        // No raw angle brackets (no HTML element) and every & begins an entity.
        expect(md.includes("<")).toBe(false);
        expect(md.includes(">")).toBe(false);
        expect(/&(?!amp;|lt;|gt;)/.test(md)).toBe(false);
        expect(decodeMarkdown(md)).toBe(s);
      }),
      { numRuns: 200 },
    );
  });
});
