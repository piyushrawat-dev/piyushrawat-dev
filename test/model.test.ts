import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildViewModel, PortraitError, type BuildViewModelOptions } from "../src/model/index";
import { baseConfig, fonts } from "./fixtures";
import { sampleStats } from "../src/sample/sampleStats";
import type { ProfileConfig } from "../src/config/schema";

const F = fonts();
const base = baseConfig();

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function run(config: ProfileConfig, opts: Partial<BuildViewModelOptions> = {}) {
  return buildViewModel(config, sampleStats, {
    fonts: F,
    sampleMode: opts.sampleMode ?? false,
    projectRoot: opts.projectRoot ?? process.cwd(),
  });
}

describe("buildViewModel (example and edge cases)", () => {
  it("draws the Placeholder_Portrait when no portrait path is set (Req 4.3)", () => {
    expect(run(base).about.card.portrait).toEqual({ kind: "placeholder" });
  });

  it("embeds a configured portrait image (Req 4.2)", () => {
    const dir = mkdtempSync(join(tmpdir(), "portrait-"));
    writeFileSync(join(dir, "portrait.png"), Buffer.concat([PNG_SIGNATURE, Buffer.alloc(8)]));
    const vm = run({ ...base, portraitPath: "portrait.png" }, { projectRoot: dir });
    expect(vm.about.card.portrait).toMatchObject({ kind: "image", format: "png" });
  });

  it("errors naming the path when the portrait file is missing (Req 4.4)", () => {
    const dir = mkdtempSync(join(tmpdir(), "portrait-"));
    expect(() => run({ ...base, portraitPath: "nope.png" }, { projectRoot: dir })).toThrowError(
      /nope\.png/,
    );
  });

  it("errors listing accepted formats for a non-image file (Req 4.5)", () => {
    const dir = mkdtempSync(join(tmpdir(), "portrait-"));
    writeFileSync(join(dir, "bad.bin"), Buffer.from("this is plainly not an image"));
    let error: unknown;
    try {
      run({ ...base, portraitPath: "bad.bin" }, { projectRoot: dir });
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(PortraitError);
    expect((error as Error).message).toMatch(/PNG, JPEG or WebP/);
  });

  it("errors stating the 200 KB limit for an oversize portrait (Req 4.6)", () => {
    const dir = mkdtempSync(join(tmpdir(), "portrait-"));
    writeFileSync(join(dir, "big.png"), Buffer.concat([PNG_SIGNATURE, Buffer.alloc(201 * 1024)]));
    let error: unknown;
    try {
      run({ ...base, portraitPath: "big.png" }, { projectRoot: dir });
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(PortraitError);
    expect((error as Error).message).toMatch(/200 KB/);
  });

  it("formats the snapshot date in the configured timezone (Req 7.2)", () => {
    // Sample fetchedAt is 2024-12-31T19:30:00Z.
    expect(run(base).snapshotLabel).toBe("2025-01-01"); // Asia/Kolkata (+5:30)
    const utc: ProfileConfig = { ...base, identity: { ...base.identity, timezone: "UTC" } };
    expect(run(utc).snapshotLabel).toBe("2024-12-31");
  });

  it('labels data "SAMPLE DATA" in sample mode (Req 13.9)', () => {
    expect(run(base, { sampleMode: true }).snapshotLabel).toBe("SAMPLE DATA");
  });
});
