import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { buildViewModel, type HonorGroupVM } from "../src/model/index";
import { baseConfig, fonts } from "./fixtures";
import { sampleStats } from "../src/sample/sampleStats";
import type { Honor } from "../src/config/schema";

const F = fonts();
const base = baseConfig();

const honorArb: fc.Arbitrary<Honor> = fc.record({
  title: fc.string({ minLength: 1, maxLength: 30 }),
  issuer: fc.string({ minLength: 1, maxLength: 20 }),
  date: fc.option(fc.string({ minLength: 1, maxLength: 10 }), { nil: undefined }),
  credentialUrl: fc.option(fc.nat({ max: 1_000_000 }).map((n) => `https://cred/${n}`), { nil: undefined }),
});

function checkGroup(group: HonorGroupVM, kind: "achievement" | "certification", entries: Honor[]): void {
  expect(group.kind).toBe(kind);
  if (entries.length === 0) {
    expect(group.items.length).toBe(1);
    expect(group.items[0].placeholder).toBe(true);
    return;
  }
  expect(group.items.length).toBe(entries.length);
  group.items.forEach((item, i) => {
    expect(item.placeholder).toBe(false);
    expect(item.title).toBe(entries[i].title);
    expect(item.issuer).toBe(entries[i].issuer);
    expect(item.date).toBe(entries[i].date);
    expect(item.url).toBe(entries[i].credentialUrl);
  });
}

describe("Property 22: honor items map entries, with a placeholder for empty kinds", () => {
  it("maps one item per entry in order per kind, one placeholder when empty, credential links carried", () => {
    fc.assert(
      fc.property(fc.array(honorArb, { maxLength: 8 }), fc.array(honorArb, { maxLength: 8 }), (achievements, certifications) => {
        const config = { ...base, honors: { achievements, certifications, comingSoonText: base.honors.comingSoonText } };
        const vm = buildViewModel(config, sampleStats, { fonts: F, sampleMode: false, projectRoot: process.cwd() });

        expect(vm.honors.length).toBe(2);
        checkGroup(vm.honors[0], "achievement", achievements);
        checkGroup(vm.honors[1], "certification", certifications);
      }),
      { numRuns: 200 },
    );
  });
});
