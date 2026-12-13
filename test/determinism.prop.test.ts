import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { drawableConfigArb } from "./arbitraries";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { fonts } from "./fixtures";
import { buildProfile, outputsOf } from "../src/generate";

const F = fonts();

// Property 14: generating twice from the same Profile_Config and Stats_Snapshot
// yields byte-identical README and Theme_Assets. This determinism is what lets
// the Refresh_Workflow commit only when something actually changed (Req 13.5).
describe("Property 14: generation is deterministic", () => {
  it("produces byte-identical README and assets from the same config and snapshot", () => {
    fc.assert(
      fc.property(drawableConfigArb, fc.boolean(), (cfg, sample) => {
        const inputs = {
          config: parseConfig(cfg),
          stats: sampleStats,
          fonts: F,
          sampleMode: sample,
          projectRoot: process.cwd(),
        };
        const first = outputsOf(buildProfile(inputs));
        const second = outputsOf(buildProfile(inputs));
        expect(second).toEqual(first);
      }),
      { numRuns: 200 },
    );
  });
});
