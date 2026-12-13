import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { loadFonts, FontChecksumError } from "../src/text/fonts";
import { toOutline, MissingGlyphError, verticalSubstitutions } from "../src/text/outline";
import { fitsBox } from "../src/text/wrap";
import { LOCK_PATH, fonts } from "./fixtures";

const F = fonts();

describe("Theme_Fonts and Text_Outlines (real pinned fonts)", () => {
  it("passes checksum verification for the committed fonts (Req 10.3)", () => {
    expect(() => loadFonts(LOCK_PATH)).not.toThrow();
  });

  it("throws a named error when a font checksum does not match (Req 10.4)", () => {
    const repoRoot = dirname(LOCK_PATH);
    const realLock = JSON.parse(readFileSync(LOCK_PATH, "utf8")) as {
      fonts: Record<string, { file: string; version: string; sha256: string }>;
    };
    const badLock = { fonts: {} as Record<string, unknown> };
    for (const [role, entry] of Object.entries(realLock.fonts)) {
      badLock.fonts[role] = { ...entry, file: resolve(repoRoot, entry.file) };
    }
    (badLock.fonts["montserrat-black"] as { sha256: string }).sha256 = "0".repeat(64);

    const dir = mkdtempSync(join(tmpdir(), "fontlock-"));
    const badLockPath = join(dir, "fonts.lock.json");
    writeFileSync(badLockPath, JSON.stringify(badLock));

    let error: unknown;
    try {
      loadFonts(badLockPath);
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(FontChecksumError);
    expect((error as FontChecksumError).file).toMatch(/Montserrat-Black/);
  });

  it("throws naming the character, code point and field for a missing glyph (Req 10.5)", () => {
    let error: unknown;
    try {
      toOutline("日", F["montserrat-black"], 20, { field: "identity.firstName" });
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(MissingGlyphError);
    const e = error as MissingGlyphError;
    expect(e.char).toBe("日");
    expect(e.codePoint).toBe("U+65E5");
    expect(e.field).toBe("identity.firstName");
    expect(e.message).toContain("U+65E5");
    expect(e.message).toContain("identity.firstName");
  });

  it("reports box overflow in pixels (Req 10.7)", () => {
    const tooWide = fitsBox("this line is far too long to fit", F["jetbrains-mono"], 20, { w: 20, h: 40 });
    expect(tooWide.ok).toBe(false);
    expect(tooWide.overflowPx).toBeGreaterThan(0);

    const fits = fitsBox("ok", F["jetbrains-mono"], 12, { w: 500, h: 40 });
    expect(fits.ok).toBe(true);
    expect(fits.overflowPx).toBe(0);
  });

  it("applies vertical glyph forms for small kana, long-vowel mark and punctuation (Req 10.6)", () => {
    const shippori = F["shippori-mincho"];
    const vmap = verticalSubstitutions(shippori);
    expect(vmap.size).toBeGreaterThan(0);

    for (const ch of ["ー", "ァ", "。"]) {
      const gi = shippori.charToGlyphIndex(ch);
      expect(vmap.has(gi)).toBe(true);
      expect(vmap.get(gi)).not.toBe(gi);
    }

    const kana = "ァー。";
    const horizontal = toOutline(kana, shippori, 40, { vertical: false });
    const vertical = toOutline(kana, shippori, 40, { vertical: true });
    expect(vertical.path).not.toBe(horizontal.path);
  });
});
