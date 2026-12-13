import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import opentype from "opentype.js";

/** The five Theme_Font roles the Generator uses. */
export type FontRole = "montserrat-black" | "montserrat-light" | "shippori-mincho" | "jetbrains-mono" | "hero-display";

export const FONT_ROLES: FontRole[] = [
  "montserrat-black",
  "montserrat-light",
  "shippori-mincho",
  "jetbrains-mono",
  "hero-display",
];

export type FontSet = Record<FontRole, opentype.Font>;

/** Thrown when a Theme_Font file's SHA-256 does not match its pin (Req 10.4). */
export class FontChecksumError extends Error {
  constructor(
    readonly file: string,
    readonly expected: string,
    readonly actual: string,
  ) {
    super(`Theme_Font checksum mismatch for ${file}: expected ${expected}, got ${actual}`);
    this.name = "FontChecksumError";
  }
}

interface LockEntry {
  file: string;
  version: string;
  sha256: string;
}

interface Lock {
  fonts: Record<string, LockEntry>;
}

/**
 * Read each pinned Theme_Font, verify its SHA-256 against fonts.lock.json, and
 * parse it with opentype.js. Font file paths are resolved relative to the lock
 * file's directory (Req 10.2, 10.3, 10.4).
 */
export function loadFonts(lockPath: string): FontSet {
  const lock = JSON.parse(readFileSync(lockPath, "utf8")) as Lock;
  const baseDir = dirname(resolve(lockPath));
  const set = {} as FontSet;

  for (const role of FONT_ROLES) {
    const entry = lock.fonts?.[role];
    if (!entry) {
      throw new Error(`fonts.lock.json is missing the "${role}" font entry`);
    }
    const filePath = resolve(baseDir, entry.file);
    const buf = readFileSync(filePath);
    const actual = createHash("sha256").update(buf).digest("hex");
    if (actual !== entry.sha256) {
      throw new FontChecksumError(entry.file, entry.sha256, actual);
    }
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    set[role] = opentype.parse(ab);
  }

  return set;
}
