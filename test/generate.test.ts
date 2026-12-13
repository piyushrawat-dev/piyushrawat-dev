import { describe, it, expect } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { main, buildProfile } from "../src/generate";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { LOCK_PATH, fonts, validConfigInput } from "./fixtures";
import type { ProfileConfigInput } from "../src/config/schema";

const F = fonts();

/** A temp project dir holding a config and a seeded Stats_Snapshot. */
function setupDir(configInput: ProfileConfigInput = validConfigInput()): string {
  const dir = mkdtempSync(join(tmpdir(), "generate-"));
  writeFileSync(join(dir, "profile.config.json"), JSON.stringify(configInput));
  mkdirSync(join(dir, "data"));
  writeFileSync(join(dir, "data", "stats.json"), JSON.stringify(sampleStats));
  return dir;
}

function paths(dir: string) {
  return {
    configPath: join(dir, "profile.config.json"),
    dataPath: join(dir, "data", "stats.json"),
    lockPath: LOCK_PATH,
    outDir: dir,
    projectRoot: dir,
  };
}

/** Snapshot the generated output (README.md + every asset) as path -> bytes. */
function readOutput(dir: string): Record<string, string> {
  const out: Record<string, string> = { "README.md": readFileSync(join(dir, "README.md"), "utf8") };
  for (const file of readdirSync(join(dir, "assets"))) {
    out[`assets/${file}`] = readFileSync(join(dir, "assets", file), "utf8");
  }
  return out;
}

describe("generate CLI", () => {
  it("writes nothing under --check (Req 13.4)", async () => {
    const dir = setupDir();
    const code = await main(["--check"], paths(dir));
    expect(code).toBe(0);
    expect(existsSync(join(dir, "README.md"))).toBe(false);
    expect(existsSync(join(dir, "assets"))).toBe(false);
  });

  it('labels every Data_Card "SAMPLE DATA" under --sample (Req 13.8, 13.9)', () => {
    const result = buildProfile({
      config: parseConfig(validConfigInput()),
      stats: sampleStats,
      fonts: F,
      sampleMode: true,
      projectRoot: process.cwd(),
    });
    for (const id of ["stats", "languages", "skyline"]) {
      const card = result.assets.find((a) => a.id === id);
      expect(card, `Data_Card ${id} is rendered`).toBeDefined();
      expect(card!.texts.some((t) => t.content === "SAMPLE DATA")).toBe(true);
    }
  });

  it("writes README.md and assets under --sample (Req 13.1, 13.8)", async () => {
    const dir = setupDir();
    const code = await main(["--sample"], paths(dir));
    expect(code).toBe(0);
    expect(existsSync(join(dir, "README.md"))).toBe(true);
    expect(existsSync(join(dir, "assets", "hero.svg"))).toBe(true);
    expect(readdirSync(join(dir, "assets")).length).toBeGreaterThan(0);
  });

  it("leaves previously generated files unchanged when a later step fails (Req 13.4)", async () => {
    const dir = setupDir();
    const p = paths(dir);

    // A clean, successful generation first.
    expect(await main([], p)).toBe(0);
    expect(existsSync(join(dir, "README.md"))).toBe(true);
    const before = readOutput(dir);

    // Point at a config that loads fine but fails during rendering: the rocket
    // emoji has no glyph in the Theme_Font used for the education line.
    const bad = validConfigInput();
    bad.identity.education = "B.Tech CSE 🚀 4th Year";
    writeFileSync(join(dir, "profile.config.json"), JSON.stringify(bad));

    expect(await main([], p)).toBe(1);
    expect(readOutput(dir)).toEqual(before);
  });
});

describe("EDITING.md (Req 14.1)", () => {
  const guide = readFileSync(fileURLToPath(new URL("../EDITING.md", import.meta.url)), "utf8").toLowerCase();

  it.each([
    ["change the portrait", "portrait"],
    ["add the portfolio link", "portfolio"],
    ["edit projects", "projects"],
    ["edit status lines", "status"],
    ["add achievements", "achievements"],
    ["add certifications", "certifications"],
    ["preview locally", "sample"],
    ["run the refresh workflow", "run workflow"],
  ])("covers how to %s", (_topic, needle) => {
    expect(guide).toContain(needle);
  });
});
