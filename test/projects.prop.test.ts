import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildViewModel } from "../src/model/index";
import { DAIJI } from "../src/model/numerals";
import { baseConfig, fonts } from "./fixtures";
import { sampleStats } from "../src/sample/sampleStats";
import type { Project } from "../src/config/schema";

const F = fonts();
const base = baseConfig();

const projectArb: fc.Arbitrary<Project> = fc.record({
  title: fc.string({ minLength: 1, maxLength: 24 }),
  subtitle: fc.string({ minLength: 1, maxLength: 12 }),
  description: fc.string({ minLength: 1, maxLength: 80 }),
  tech: fc.array(fc.constantFrom("TypeScript", "Go", "Python", "Rust"), { minLength: 1, maxLength: 4 }),
  repoUrl: fc.nat({ max: 1_000_000 }).map((n) => `https://github.com/u/r${n}`),
  liveUrl: fc.option(fc.nat({ max: 1_000_000 }).map((n) => `https://live/${n}`), { nil: undefined }),
});

describe("Property 10: project cards are an order-preserving bijection", () => {
  it("renders exactly one card per project in order, each carrying its repoUrl", () => {
    fc.assert(
      fc.property(fc.array(projectArb, { minLength: 2, maxLength: 6 }), (projects) => {
        const vm = buildViewModel({ ...base, projects }, sampleStats, {
          fonts: F,
          sampleMode: false,
          projectRoot: process.cwd(),
        });

        expect(vm.projects.length).toBe(projects.length);
        vm.projects.forEach((card, i) => {
          expect(card.index).toBe(i);
          expect(card.numeral).toBe(DAIJI[i]);
          expect(card.title).toBe(projects[i].title);
          expect(card.repoUrl).toBe(projects[i].repoUrl);
          expect(card.liveUrl).toBe(projects[i].liveUrl);
        });
      }),
      { numRuns: 200 },
    );
  });
});
