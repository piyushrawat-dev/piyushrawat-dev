// Generator CLI. Orchestrates the strict pipeline: load + validate config, load
// fonts and data (or Sample_Data under --sample), build the ViewModel, render
// every Theme_Asset, validate each asset and the bundle, compose the README, and
// finally write everything atomically. All computation happens before any write,
// so a failure leaves existing files unchanged (Req 13.4). Flags: --sample uses
// Sample_Data and labels every Data_Card "SAMPLE DATA" (Req 13.8, 13.9); --check
// validates only and writes nothing. Errors are named and exit non-zero (Req 13.1).

import { readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config/load";
import type { ProfileConfig } from "./config/schema";
import { loadFonts, type FontSet } from "./text/fonts";
import { buildViewModel, type PortraitMode } from "./model/index";
import { renderAllAssets } from "./render/index";
import type { RenderedAsset } from "./render/svg";
import { validateAsset, validateBundle } from "./validateAssets";
import { composeReadme } from "./readme";
import { writeOutputs, type OutputFile } from "./write";
import { sampleStats } from "./sample/sampleStats";
import type { StatsSnapshot } from "./types";

export interface BuildInputs {
  config: ProfileConfig;
  stats: StatsSnapshot;
  fonts: FontSet;
  sampleMode: boolean;
  /** Root the portrait path is resolved against. */
  projectRoot: string;
}

export interface BuildResult {
  readme: string;
  assets: RenderedAsset[];
}

const MIME: Record<"png" | "jpeg" | "webp", string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/** Inline a configured portrait as a self-contained data: URI (Req 12.7); none when placeholder. */
function portraitDataUri(portrait: PortraitMode, projectRoot: string): string | undefined {
  if (portrait.kind !== "image") return undefined;
  const bytes = readFileSync(resolve(projectRoot, portrait.path));
  return `data:${MIME[portrait.format]};base64,${bytes.toString("base64")}`;
}

/**
 * Pure generation: build the ViewModel, render every Theme_Asset, validate each
 * asset and the combined bundle, then compose the README. Throws (writing
 * nothing) if any step fails, which is what keeps a failed run from touching the
 * existing output (Req 13.4).
 */
export function buildProfile(inputs: BuildInputs): BuildResult {
  const { config, stats, fonts, sampleMode, projectRoot } = inputs;
  const vm = buildViewModel(config, stats, { fonts, sampleMode, projectRoot });
  const assets = renderAllAssets(vm, fonts, {
    portraitDataUri: portraitDataUri(vm.about.card.portrait, projectRoot),
  });
  for (const asset of assets) validateAsset(asset);
  validateBundle(assets);
  const readme = composeReadme(vm);
  return { readme, assets };
}

/** The full output set (README.md + assets/*.svg) for a build result, in README order. */
export function outputsOf(result: BuildResult): OutputFile[] {
  return [
    { relPath: "README.md", content: result.readme },
    ...result.assets.map((a) => ({ relPath: `assets/${a.filename}`, content: a.svg })),
  ];
}

export interface GeneratePaths {
  configPath?: string;
  dataPath?: string;
  lockPath?: string;
  /** Directory the README and assets/ are written to. */
  outDir?: string;
  /** Root used for the config/data/font defaults and portrait resolution. */
  projectRoot?: string;
}

function loadSnapshot(dataPath: string): StatsSnapshot {
  let text: string;
  try {
    text = readFileSync(dataPath, "utf8");
  } catch (err) {
    throw new Error(
      `Could not read the Stats_Snapshot at ${dataPath}: ${(err as Error).message}. ` +
        "Run `npm run fetch`, or preview with `npm run generate -- --sample`.",
    );
  }
  return JSON.parse(text) as StatsSnapshot;
}

/** Generator CLI entry. Returns a process exit code. */
export async function main(argv: string[], paths: GeneratePaths = {}): Promise<number> {
  const sample = argv.includes("--sample");
  const check = argv.includes("--check");
  const root = paths.projectRoot ?? process.cwd();
  const configPath = paths.configPath ?? join(root, "profile.config.json");
  const lockPath = paths.lockPath ?? join(root, "fonts.lock.json");
  const dataPath = paths.dataPath ?? join(root, "data", "stats.json");
  const outDir = paths.outDir ?? root;
  const projectRoot = paths.projectRoot ?? root;

  try {
    const config = loadConfig(configPath);
    const fonts = loadFonts(lockPath);
    const stats = sample ? sampleStats : loadSnapshot(dataPath);
    const result = buildProfile({ config, stats, fonts, sampleMode: sample, projectRoot });

    if (check) {
      process.stdout.write(
        `Validated the Profile_Config and ${result.assets.length} Theme_Assets. No files written (--check).\n`,
      );
      return 0;
    }

    writeOutputs(outDir, outputsOf(result));
    process.stdout.write(`Generated README.md and ${result.assets.length} Theme_Assets in ${outDir}.\n`);
    return 0;
  } catch (err) {
    const e = err as Error;
    process.stderr.write(`${e.name || "Error"}: ${e.message}\n`);
    return 1;
  }
}

const isMain = (() => {
  try {
    return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) {
  void main(process.argv.slice(2)).then((code) => process.exit(code));
}
