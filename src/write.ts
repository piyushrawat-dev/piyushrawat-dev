// Atomic output write. The Generator computes the full set of output bytes in
// memory first; this module stages every file to a temporary sibling path and
// only renames them into place once all have been written. A failure mid-write
// removes the partial temp files and throws, so a failed run leaves the already
// generated files unchanged (Req 13.4).

import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

/** One file to write, named relative to the output directory. */
export interface OutputFile {
  /** e.g. "README.md" or "assets/hero.svg". */
  relPath: string;
  content: string;
}

/**
 * Write the complete output set to `outDir`. Each file's bytes are staged to a
 * `.tmp` sibling first; only after every file has staged successfully are they
 * renamed into place. If staging throws, the partial temp files are removed and
 * the error is rethrown, leaving any existing output untouched (Req 13.4).
 */
export function writeOutputs(outDir: string, files: OutputFile[]): void {
  const staged: Array<{ tmp: string; dest: string }> = [];
  try {
    for (const file of files) {
      const dest = resolve(outDir, file.relPath);
      mkdirSync(dirname(dest), { recursive: true });
      const tmp = `${dest}.tmp`;
      writeFileSync(tmp, file.content);
      staged.push({ tmp, dest });
    }
  } catch (err) {
    for (const s of staged) {
      try {
        rmSync(s.tmp, { force: true });
      } catch {
        // Best-effort cleanup; the original files are already safe.
      }
    }
    throw err;
  }

  for (const s of staged) {
    renameSync(s.tmp, s.dest);
  }
}
